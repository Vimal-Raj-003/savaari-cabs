import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

async function loadDep(pkgName, localFallbackRel) {
  try {
    return await import(pkgName);
  } catch {
    return await import(localFallbackRel);
  }
}

const baileysMod = await loadDep('@whiskeysockets/baileys', '../national-supermarket/node_modules/@whiskeysockets/baileys/lib/index.js');
const { DisconnectReason, fetchLatestBaileysVersion, makeWASocket, useMultiFileAuthState } = baileysMod;
const pinoMod = await loadDep('pino', '../national-supermarket/node_modules/pino/pino.js');
const pino = pinoMod.default || pinoMod;
const qrMod = await loadDep('qrcode', '../national-supermarket/node_modules/qrcode/lib/index.js');
const QRCode = qrMod.default || qrMod;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.resolve(__dirname, 'data', 'wa-baileys-auth');

let activeSock = null;
let startingPromise = null;
let reconnectTimer = null;

const waState = {
  status: 'DISCONNECTED', // 'DISCONNECTED' | 'CONNECTING' | 'QR_READY' | 'CONNECTED'
  qrDataUrl: '',
  connectedPhone: '',
  connectedName: '',
  lastError: '',
  messagesSentCount: 0,
  updatedAt: new Date().toISOString(),
};

const sendQueue = [];
let processingQueue = false;

function extractPhoneFromJid(jid = '') {
  const raw = String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
  if (!raw) return '';
  if (raw.length === 12 && raw.startsWith('91')) {
    return `+91 ${raw.slice(2, 7)} ${raw.slice(7)}`;
  }
  return `+${raw}`;
}

export function getBaileysState() {
  return { ...waState };
}

function hasSavedCreds() {
  try {
    return fs.existsSync(path.join(AUTH_DIR, 'creds.json'));
  } catch {
    return false;
  }
}

function clearAuthFolder() {
  try {
    if (fs.existsSync(AUTH_DIR)) {
      fs.rmSync(AUTH_DIR, { recursive: true, force: true });
    }
  } catch {
    // Ignore file lock
  }
}

export async function startBaileysSession({ wipeExisting = false } = {}) {
  if (startingPromise) return startingPromise;

  startingPromise = (async () => {
    try {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (activeSock) {
        try {
          activeSock.ev.removeAllListeners('connection.update');
          activeSock.ev.removeAllListeners('creds.update');
          activeSock.end(undefined);
        } catch {
          // Ignore old close
        }
        activeSock = null;
      }

      if (wipeExisting) clearAuthFolder();
      fs.mkdirSync(AUTH_DIR, { recursive: true });

      waState.status = 'CONNECTING';
      waState.lastError = '';
      waState.updatedAt = new Date().toISOString();

      const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
      let version = [2, 3000, 1019707846];
      try {
        const latest = await fetchLatestBaileysVersion();
        if (latest?.version) version = latest.version;
      } catch {
        // Fallback version
      }

      const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['Safarri Cabs OTP', 'Chrome', '122.0.0'],
        syncFullHistory: false,
        markOnlineOnConnect: false,
      });

      activeSock = sock;
      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          try {
            waState.qrDataUrl = await QRCode.toDataURL(qr, { width: 260, margin: 2 });
            waState.status = 'QR_READY';
            waState.lastError = '';
            waState.updatedAt = new Date().toISOString();
          } catch (qrErr) {
            waState.lastError = qrErr?.message || 'QR render failed';
          }
        }

        if (connection === 'open') {
          waState.status = 'CONNECTED';
          waState.qrDataUrl = '';
          waState.connectedPhone = extractPhoneFromJid(sock.user?.id || '');
          waState.connectedName = sock.user?.name || 'Safarri WhatsApp';
          waState.lastError = '';
          waState.updatedAt = new Date().toISOString();
          console.log(`[SAFARRI WHATSAPP] Connected as ${waState.connectedPhone}`);
        }

        if (connection === 'close') {
          const statusCode =
            lastDisconnect?.error?.output?.statusCode ||
            lastDisconnect?.error?.data?.statusCode ||
            0;
          const loggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;

          activeSock = null;
          if (loggedOut) {
            clearAuthFolder();
            waState.status = 'DISCONNECTED';
            waState.qrDataUrl = '';
            waState.connectedPhone = '';
            waState.connectedName = '';
            waState.lastError = 'Logged out from phone. Click Link WhatsApp QR to connect again.';
          } else if (hasSavedCreds()) {
            waState.status = 'CONNECTING';
            waState.qrDataUrl = '';
            reconnectTimer = setTimeout(() => {
              void startBaileysSession({ wipeExisting: false });
            }, 4000);
          } else {
            waState.status = 'DISCONNECTED';
            waState.qrDataUrl = '';
          }
          waState.updatedAt = new Date().toISOString();
        }
      });

      return getBaileysState();
    } catch (err) {
      waState.status = 'DISCONNECTED';
      waState.lastError = err?.message || 'Unable to start WhatsApp session';
      waState.updatedAt = new Date().toISOString();
      return getBaileysState();
    } finally {
      startingPromise = null;
    }
  })();

  return startingPromise;
}

export async function disconnectBaileysSession() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (activeSock) {
    try {
      await activeSock.logout();
    } catch {
      try {
        activeSock.end(undefined);
      } catch {
        // Ignore
      }
    }
    activeSock = null;
  }
  clearAuthFolder();
  waState.status = 'DISCONNECTED';
  waState.qrDataUrl = '';
  waState.connectedPhone = '';
  waState.connectedName = '';
  waState.lastError = '';
  waState.updatedAt = new Date().toISOString();
  return getBaileysState();
}

export function initBaileysIfPreviouslyLinked() {
  if (hasSavedCreds()) {
    void startBaileysSession({ wipeExisting: false });
  }
}

async function resolveWhatsAppJid(sock, phone10, countryCode = '+91') {
  const clean = String(phone10 || '').replace(/\D/g, '').slice(-10);
  if (clean.length !== 10) throw new Error('Invalid 10-digit mobile number.');
  const cc = String(countryCode || '91').replace(/\D/g, '') || '91';
  const fullNum = `${cc}${clean}`;
  const defaultJid = `${fullNum}@s.whatsapp.net`;
  try {
    const results = await sock.onWhatsApp(fullNum);
    if (Array.isArray(results) && results.length > 0) {
      if (results[0].exists === false) {
        throw new Error(`+${cc} ${clean} is not registered on WhatsApp.`);
      }
      if (results[0].jid) return results[0].jid;
    }
  } catch (err) {
    if (String(err?.message || '').includes('not registered')) throw err;
  }
  return defaultJid;
}

async function drainSendQueue() {
  if (processingQueue) return;
  processingQueue = true;
  while (sendQueue.length > 0) {
    const job = sendQueue.shift();
    if (!job) continue;
    try {
      if (!activeSock || waState.status !== 'CONNECTED') {
        throw new Error('WhatsApp is not linked.');
      }
      const jid = await resolveWhatsAppJid(activeSock, job.phone10, job.countryCode);
      await activeSock.sendMessage(jid, { text: job.textBody || '' });
      waState.messagesSentCount += 1;
      waState.updatedAt = new Date().toISOString();
      job.resolve({ sent: true, channel: 'WHATSAPP_LINKED' });
    } catch (err) {
      job.resolve({
        sent: false,
        channel: 'WHATSAPP_ERROR',
        error: err?.message || 'WhatsApp send failed',
      });
    }
    if (sendQueue.length > 0) {
      await new Promise((r) => setTimeout(r, 1200));
    }
  }
  processingQueue = false;
}

export function sendViaBaileysQueue({ phone10, countryCode = '+91', textBody }) {
  if (!activeSock || waState.status !== 'CONNECTED') {
    return Promise.resolve({ sent: false, channel: 'NOT_CONNECTED' });
  }
  return new Promise((resolve) => {
    sendQueue.push({ phone10, countryCode, textBody, resolve });
    void drainSendQueue();
  });
}
