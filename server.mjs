import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import {
  disconnectBaileysSession,
  getBaileysState,
  initBaileysIfPreviouslyLinked,
  sendViaBaileysQueue,
  startBaileysSession,
} from './baileysManager.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');

fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// 1. Load Environment Variables (local .env + VIMS portal fallback .env)
// ---------------------------------------------------------------------------
function loadEnvFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    // Ignore unreadable external .env
  }
}

loadEnvFile(path.join(__dirname, '.env'));
loadEnvFile('C:\\Users\\CT\\Desktop\\automation\\ai_automation_portal\\.env');

const PORT = Number(process.env.PORT || 3070);
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || '';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || '';
const SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || 'sarath';
const SUPER_ADMIN_PASS = process.env.SUPER_ADMIN_PASS || 'sarath@123';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// ---------------------------------------------------------------------------
// 2. SQLite Database Initialization
// ---------------------------------------------------------------------------
const db = new DatabaseSync(path.join(DATA_DIR, 'safarri.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_code TEXT UNIQUE NOT NULL,
    trip_type TEXT NOT NULL,
    from_city TEXT NOT NULL,
    to_city TEXT,
    pickup_date TEXT NOT NULL,
    return_date TEXT,
    pickup_time TEXT NOT NULL,
    local_package TEXT,
    airport_direction TEXT,
    car_id TEXT NOT NULL,
    car_name TEXT NOT NULL,
    fuel_type TEXT NOT NULL,
    luggage_carrier INTEGER DEFAULT 0,
    distance_km INTEGER NOT NULL,
    base_fare INTEGER NOT NULL,
    taxes INTEGER NOT NULL,
    carrier_fee INTEGER DEFAULT 0,
    total_fare INTEGER NOT NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    pickup_address TEXT NOT NULL,
    payment_mode TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'PENDING',
    razorpay_order_id TEXT,
    razorpay_payment_id TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    topic TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event TEXT NOT NULL,
    ip TEXT,
    meta TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS fleet_rates (
    car_id TEXT PRIMARY KEY,
    rate_per_km REAL NOT NULL,
    discount_pct INTEGER NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    country_code TEXT NOT NULL DEFAULT '+91',
    phone TEXT UNIQUE NOT NULL,
    name TEXT DEFAULT '',
    email TEXT DEFAULT '',
    last_login_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS otp_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL,
    otp_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sms_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    provider TEXT NOT NULL DEFAULT 'none',
    api_key TEXT DEFAULT '',
    extra_id TEXT DEFAULT '',
    from_number TEXT DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS fleet_vehicles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    badge TEXT NOT NULL DEFAULT 'or similar',
    rating TEXT NOT NULL DEFAULT '4.8',
    seats TEXT NOT NULL DEFAULT '4 seater AC Cab',
    bags TEXT NOT NULL DEFAULT '3 bags',
    image TEXT NOT NULL DEFAULT '/assets/car-sedan.jpg',
    fuels TEXT NOT NULL DEFAULT 'CNG,Diesel',
    rate_per_km REAL NOT NULL,
    post_limit_rate REAL NOT NULL DEFAULT 18,
    mrp_multiplier REAL NOT NULL DEFAULT 1.15,
    discount_pct INTEGER NOT NULL DEFAULT 12,
    carrier_fee INTEGER NOT NULL DEFAULT 149,
    local_base_8h INTEGER NOT NULL DEFAULT 2049,
    airport_base INTEGER NOT NULL DEFAULT 999,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS coupons (
    code TEXT PRIMARY KEY,
    type TEXT NOT NULL DEFAULT 'flat',
    value INTEGER NOT NULL,
    min_fare INTEGER NOT NULL DEFAULT 800,
    max_discount INTEGER NOT NULL DEFAULT 500,
    label TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS service_locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    loc_type TEXT NOT NULL DEFAULT 'city',
    region TEXT NOT NULL DEFAULT 'India',
    created_at TEXT NOT NULL
  );
`);

const DEFAULT_LOCATIONS = [
  { name: 'Chennai, Tamil Nadu', loc_type: 'city', region: 'Tamil Nadu' },
  { name: 'Tiruvannamalai, Tamil Nadu', loc_type: 'city', region: 'Tamil Nadu' },
  { name: 'Coimbatore, Tamil Nadu', loc_type: 'city', region: 'Tamil Nadu' },
  { name: 'Madurai, Tamil Nadu', loc_type: 'city', region: 'Tamil Nadu' },
  { name: 'Bangalore, Karnataka', loc_type: 'city', region: 'Karnataka' },
  { name: 'Mumbai, Maharashtra', loc_type: 'city', region: 'Maharashtra' },
  { name: 'New Delhi, Delhi', loc_type: 'city', region: 'Delhi NCR' },
  { name: 'Hyderabad, Telangana', loc_type: 'city', region: 'Telangana' },
  { name: 'Haridwar, Uttarakhand', loc_type: 'city', region: 'Uttarakhand' },
  { name: 'Chennai International Airport (MAA), Chennai', loc_type: 'airport', region: 'Tamil Nadu' },
  { name: 'Kempegowda International Airport (BLR), Bangalore', loc_type: 'airport', region: 'Karnataka' },
];
if (db.prepare('SELECT COUNT(*) AS c FROM service_locations').get().c === 0) {
  const insLoc = db.prepare('INSERT OR IGNORE INTO service_locations (name, loc_type, region, created_at) VALUES (?, ?, ?, ?)');
  for (const loc of DEFAULT_LOCATIONS) {
    insLoc.run(loc.name, loc.loc_type, loc.region, new Date().toISOString());
  }
}

// Safe schema migrations for driver dispatch & coupon discount columns
try { db.exec('ALTER TABLE bookings ADD COLUMN coupon_code TEXT DEFAULT ""'); } catch {}
try { db.exec('ALTER TABLE bookings ADD COLUMN discount_amount INTEGER DEFAULT 0'); } catch {}
try { db.exec('ALTER TABLE bookings ADD COLUMN driver_name TEXT DEFAULT ""'); } catch {}
try { db.exec('ALTER TABLE bookings ADD COLUMN driver_phone TEXT DEFAULT ""'); } catch {}
try { db.exec('ALTER TABLE bookings ADD COLUMN cab_number TEXT DEFAULT ""'); } catch {}

const DEFAULT_COUPONS = [
  { code: 'SARATH200', type: 'flat', value: 200, min_fare: 1000, max_discount: 200, label: '₹200 OFF on Intercity Cabs' },
  { code: 'WELCOME150', type: 'flat', value: 150, min_fare: 800, max_discount: 150, label: '₹150 OFF Welcome Discount' },
  { code: 'FIRST10', type: 'percent', value: 10, min_fare: 900, max_discount: 500, label: '10% OFF up to ₹500' },
];

db.prepare('INSERT OR IGNORE INTO coupons (code, type, value, min_fare, max_discount, label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
  .run('SARATH200', 'flat', 200, 1000, 200, '₹200 OFF on Intercity Cabs', new Date().toISOString());

if (db.prepare('SELECT COUNT(*) AS c FROM coupons').get().c === 0) {
  const insC = db.prepare('INSERT OR IGNORE INTO coupons (code, type, value, min_fare, max_discount, label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const c of DEFAULT_COUPONS) {
    insC.run(c.code, c.type, c.value, c.min_fare, c.max_discount, c.label, new Date().toISOString());
  }
}

function applyCoupon(code, subtotal) {
  const key = String(code || '').trim().toUpperCase();
  const c = db.prepare('SELECT * FROM coupons WHERE code = ?').get(key);
  if (!c) return { valid: false, discount: 0, code: '', message: 'Invalid coupon code.' };
  if (subtotal < c.min_fare) {
    return { valid: false, discount: 0, code: '', message: `Minimum fare ₹${c.min_fare} required for ${key}.` };
  }
  const discount = c.type === 'percent'
    ? Math.min(c.max_discount || 500, Math.round((subtotal * c.value) / 100))
    : c.value;
  return { valid: true, discount, code: key, label: c.label || `${key} applied` };
}

function logAudit(event, ip, meta = {}) {
  try {
    db.prepare('INSERT INTO audit_logs (event, ip, meta, created_at) VALUES (?, ?, ?, ?)')
      .run(event, String(ip || 'unknown'), JSON.stringify(meta), new Date().toISOString());
  } catch {
    // Non-fatal
  }
}

// ---------------------------------------------------------------------------
// 3. Security Shield: Sanitization, Rate Limiter, Timing-Safe Admin Auth
// ---------------------------------------------------------------------------
function sanitize(str, maxLen = 240) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function isValidPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

const rateBuckets = new Map();
function checkRateLimit(ip, limit = 160, windowMs = 60_000) {
  const now = Date.now();
  const list = (rateBuckets.get(ip) || []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    rateBuckets.set(ip, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(ip, list);
  return true;
}

const adminStrikes = new Map();
function timingSafeEqualStr(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function createUserToken(phone) {
  const payload = Buffer.from(JSON.stringify({ phone, role: 'CUSTOMER', exp: Date.now() + 7 * 86400_000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyUserToken(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!timingSafeEqualStr(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.role !== 'CUSTOMER' || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function getActiveSmsConfig() {
  const row = db.prepare('SELECT provider, api_key, extra_id, from_number FROM sms_config WHERE id = 1').get();
  if (row && row.provider && row.provider !== 'none' && row.api_key) {
    return row;
  }
  if (process.env.TWOFACTOR_API_KEY) {
    return { provider: 'twofactor', api_key: process.env.TWOFACTOR_API_KEY, extra_id: '', from_number: '' };
  }
  if (process.env.FAST2SMS_API_KEY) {
    return { provider: 'fast2sms', api_key: process.env.FAST2SMS_API_KEY, extra_id: '', from_number: '' };
  }
  if (process.env.MSG91_AUTH_KEY) {
    return { provider: 'msg91', api_key: process.env.MSG91_AUTH_KEY, extra_id: process.env.MSG91_TEMPLATE_ID || '', from_number: '' };
  }
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) {
    return { provider: 'twilio', api_key: process.env.TWILIO_AUTH_TOKEN, extra_id: process.env.TWILIO_ACCOUNT_SID, from_number: process.env.TWILIO_FROM_NUMBER };
  }
  return { provider: 'none', api_key: '', extra_id: '', from_number: '' };
}

function httpsJsonRequest(options, payloadStr) {
  return new Promise((resolve) => {
    const req = https.request({ ...options, timeout: 9000 }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, body: data }));
    });
    req.on('error', (err) => resolve({ ok: false, status: 0, body: err.message }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0, body: 'timeout' }); });
    if (payloadStr) req.write(payloadStr);
    req.end();
  });
}

async function sendSmsOtpExternal(phone10, otp, countryCode = '+91') {
  const cfg = getActiveSmsConfig();
  if (cfg.provider === 'none' || !cfg.api_key) {
    return { delivered: false, channel: 'demo' };
  }

  if (cfg.provider === 'twofactor') {
    const res = await httpsJsonRequest({
      hostname: '2factor.in',
      path: `/API/V1/${encodeURIComponent(cfg.api_key)}/SMS/${encodeURIComponent(countryCode + phone10)}/${encodeURIComponent(otp)}`,
      method: 'GET',
    });
    return { delivered: res.ok, channel: '2factor' };
  }

  if (cfg.provider === 'fast2sms') {
    const payload = JSON.stringify({ route: 'otp', variables_values: String(otp), numbers: String(phone10) });
    const res = await httpsJsonRequest({
      hostname: 'www.fast2sms.com',
      path: '/dev/bulkV2',
      method: 'POST',
      headers: {
        authorization: cfg.api_key,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
    }, payload);
    return { delivered: res.ok, channel: 'fast2sms' };
  }

  if (cfg.provider === 'msg91') {
    const payload = JSON.stringify({ template_id: cfg.extra_id, mobile: `91${phone10}`, otp: String(otp) });
    const res = await httpsJsonRequest({
      hostname: 'control.msg91.com',
      path: '/api/v5/otp',
      method: 'POST',
      headers: {
        authkey: cfg.api_key,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
    }, payload);
    return { delivered: res.ok, channel: 'msg91' };
  }

  if (cfg.provider === 'twilio' && cfg.extra_id && cfg.from_number) {
    const form = new URLSearchParams({
      To: `${countryCode}${phone10}`,
      From: cfg.from_number,
      Body: `Your Sarath Cabs login OTP is ${otp}. Valid for 5 minutes.`,
    }).toString();
    const auth = Buffer.from(`${cfg.extra_id}:${cfg.api_key}`).toString('base64');
    const res = await httpsJsonRequest({
      hostname: 'api.twilio.com',
      path: `/2010-04-01/Accounts/${encodeURIComponent(cfg.extra_id)}/Messages.json`,
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(form),
      },
    }, form);
    return { delivered: res.ok, channel: 'twilio' };
  }

  return { delivered: false, channel: 'demo' };
}

function createAdminToken(email) {
  const payload = Buffer.from(JSON.stringify({ email, role: 'SUPER_ADMIN', exp: Date.now() + 8 * 3600_000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!timingSafeEqualStr(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.role !== 'SUPER_ADMIN' || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 4. Fleet Catalog & Deterministic Server-Side Fare Calculator
// ---------------------------------------------------------------------------
const FLEET = [
  {
    id: 'hatchback',
    name: 'Wagon R, Swift',
    badge: 'or similar',
    rating: '4.8',
    seats: '4 seater AC Cab',
    bags: '2 bags',
    image: '/assets/car-hatchback.jpg',
    fuels: ['CNG', 'EV', 'Diesel'],
    ratePerKm: 13.5,
    postLimitRate: 18,
    mrpMultiplier: 1.11,
    discountPct: 10,
    carrierFee: 149,
    localBase8h: 1899,
    airportBase: 899,
  },
  {
    id: 'sedan',
    name: 'Dzire, Etios',
    badge: 'or similar',
    rating: '4.8',
    seats: '4 seater AC Cab',
    bags: '3 bags',
    image: '/assets/car-sedan.jpg',
    fuels: ['CNG', 'EV', 'Diesel'],
    ratePerKm: 13.85,
    postLimitRate: 18,
    mrpMultiplier: 1.12,
    discountPct: 11,
    carrierFee: 149,
    localBase8h: 2049,
    airportBase: 999,
  },
  {
    id: 'ertiga',
    name: 'Ertiga',
    badge: 'or similar',
    rating: '4.8',
    seats: '6 seater AC Cab',
    bags: '4 bags',
    image: '/assets/car-suv.jpg',
    fuels: ['CNG', 'Diesel'],
    ratePerKm: 19.35,
    postLimitRate: 20.75,
    mrpMultiplier: 1.265,
    discountPct: 21,
    carrierFee: 199,
    localBase8h: 2799,
    airportBase: 1399,
  },
  {
    id: 'innova',
    name: 'Toyota Innova',
    badge: 'exact model',
    rating: '4.6',
    seats: '6 seater AC Cab',
    bags: '5 bags',
    image: '/assets/car-suv.jpg',
    fuels: ['Diesel'],
    ratePerKm: 25.1,
    postLimitRate: 21.25,
    mrpMultiplier: 1.458,
    discountPct: 31,
    carrierFee: 249,
    localBase8h: 3499,
    airportBase: 1699,
  },
  {
    id: 'crysta',
    name: 'Innova Crysta (6+1)',
    badge: 'exact model',
    rating: '4.6',
    seats: '6 seater AC Cab',
    bags: '6 bags',
    image: '/assets/car-suv.jpg',
    fuels: ['Diesel'],
    ratePerKm: 25.37,
    postLimitRate: 21.25,
    mrpMultiplier: 1.458,
    discountPct: 31,
    carrierFee: 249,
    localBase8h: 3799,
    airportBase: 1849,
  },
];

const ROUTE_DISTANCES = {
  'bangalore|mysore': 145,
  'bangalore|chennai': 346,
  'bangalore|coimbatore': 365,
  'bangalore|hyderabad': 570,
  'bangalore|coorg': 265,
  'bangalore|ooty': 275,
  'bangalore|pondicherry': 315,
  'bangalore|tirupati': 250,
  'chennai|pondicherry': 155,
  'chennai|tiruvannamalai': 195,
  'chennai|madurai': 462,
  'chennai|coimbatore': 505,
  'chennai|tirupati': 138,
  'chennai|vellore': 140,
  'chennai|trichy': 332,
  'chennai|salem': 342,
  'coimbatore|ooty': 86,
  'madurai|rameswaram': 173,
  'madurai|kodaikanal': 117,
  'mumbai|pune': 150,
  'mumbai|lonavala': 85,
  'mumbai|nashik': 168,
  'mumbai|goa': 588,
  'mumbai|ahmedabad': 525,
  'new delhi|agra': 233,
  'new delhi|jaipur': 281,
  'new delhi|chandigarh': 245,
  'new delhi|dehradun': 255,
  'new delhi|haridwar': 220,
  'hyderabad|vijayawada': 275,
  'hyderabad|tirupati': 555,
  'kochi|munnar': 130,
  'kochi|alleppey': 55,
  'kochi|trivandrum': 205,
  'ahmedabad|vadodara': 112,
  'ahmedabad|udaipur': 262,
};

// Load persisted Super Admin fleet rate overrides + custom added vehicles from SQLite
for (const saved of db.prepare('SELECT car_id, rate_per_km, discount_pct FROM fleet_rates').all()) {
  const match = FLEET.find((c) => c.id === saved.car_id);
  if (match) {
    match.ratePerKm = Number(saved.rate_per_km);
    match.discountPct = Number(saved.discount_pct);
  }
}

for (const row of db.prepare('SELECT * FROM fleet_vehicles ORDER BY created_at ASC').all()) {
  if (!FLEET.some((c) => c.id === row.id)) {
    FLEET.push({
      id: row.id,
      name: row.name,
      badge: row.badge,
      rating: row.rating,
      seats: row.seats,
      bags: row.bags,
      image: row.image,
      fuels: String(row.fuels || 'Diesel').split(',').map((f) => f.trim()).filter(Boolean),
      ratePerKm: Number(row.rate_per_km),
      postLimitRate: Number(row.post_limit_rate),
      mrpMultiplier: Number(row.mrp_multiplier),
      discountPct: Number(row.discount_pct),
      carrierFee: Number(row.carrier_fee),
      localBase8h: Number(row.local_base_8h),
      airportBase: Number(row.airport_base),
      custom: true,
    });
  }
}

function normCity(c) {
  return String(c || '').split(',')[0].trim().toLowerCase();
}

function estimateDistanceKm(fromCity, toCity, tripType, localPackage) {
  if (tripType === 'local') {
    const match = String(localPackage || '8 hrs | 80 km').match(/(\d+)\s*km/i);
    return match ? Number(match[1]) : 80;
  }
  if (tripType === 'airport') return 40;

  const a = normCity(fromCity);
  const b = normCity(toCity);
  const direct = ROUTE_DISTANCES[`${a}|${b}`] || ROUTE_DISTANCES[`${b}|${a}`];
  const oneWay = direct || (145 + ((a.length * 29 + b.length * 37) % 240));
  return tripType === 'roundTrip' ? Math.max(250, oneWay * 2) : oneWay;
}

function computeVehicleQuotes({ tripType, fromCity, toCity, localPackage, pickupDate, returnDate }) {
  const distanceKm = estimateDistanceKm(fromCity, toCity, tripType, localPackage);

  let days = 1;
  if (tripType === 'roundTrip' && pickupDate && returnDate) {
    const d1 = new Date(pickupDate);
    const d2 = new Date(returnDate);
    if (!Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime()) && d2 >= d1) {
      days = Math.max(1, Math.round((d2 - d1) / 86_400_000) + 1);
    }
  }

  return FLEET.map((car) => {
    let baseFare;
    if (tripType === 'local') {
      const factor = distanceKm / 80;
      baseFare = Math.round(car.localBase8h * Math.max(0.45, factor));
    } else if (tripType === 'airport') {
      baseFare = car.airportBase;
    } else if (tripType === 'roundTrip') {
      const billedKm = Math.max(distanceKm, days * 250);
      baseFare = Math.round(billedKm * (car.ratePerKm * 0.92) + days * 300);
    } else {
      baseFare = Math.round(distanceKm * car.ratePerKm);
    }

    const mrpFare = Math.round(baseFare * car.mrpMultiplier);
    const taxes = Math.round(baseFare * 0.05 + (tripType === 'airport' ? 140 : 400));

    return {
      ...car,
      distanceKm: tripType === 'roundTrip' ? Math.max(distanceKm, days * 250) : distanceKm,
      days,
      baseFare,
      mrpFare,
      taxes,
      inclusions: [
        'Driver Allowance',
        'Base Fare and Fuel Charges',
        tripType === 'local' ? 'City Fuel & Chauffeur Charges' : 'State Tax & Toll',
        tripType === 'oneWay' ? 'Only One Pickup and Drop' : 'Multiple Stops Allowed',
        'GST (5%)',
        car.bags,
        'AC',
      ],
      exclusions: [
        `Beyond package km charged at ₹${car.postLimitRate}/km after ${tripType === 'roundTrip' ? Math.max(distanceKm, days * 250) : distanceKm} km`,
        'Parking & Airport entry fees (if applicable)',
      ],
    };
  });
}

// ---------------------------------------------------------------------------
// 5. Razorpay Order Creation Helper
// ---------------------------------------------------------------------------
function createRazorpayOrderApi(amountPaise, receipt) {
  return new Promise((resolve) => {
    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      resolve({
        mode: 'demo',
        id: 'order_demo_' + crypto.randomBytes(6).toString('hex'),
        amount: amountPaise,
        currency: 'INR',
      });
      return;
    }

    const payload = JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      payment_capture: 1,
    });

    const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
    const req = https.request(
      {
        hostname: 'api.razorpay.com',
        path: '/v1/orders',
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
        timeout: 8000,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (res.statusCode >= 200 && res.statusCode < 300 && parsed.id) {
              resolve({ mode: 'live', ...parsed });
            } else {
              resolve({
                mode: 'demo',
                id: 'order_demo_' + crypto.randomBytes(6).toString('hex'),
                amount: amountPaise,
                currency: 'INR',
              });
            }
          } catch {
            resolve({
              mode: 'demo',
              id: 'order_demo_' + crypto.randomBytes(6).toString('hex'),
              amount: amountPaise,
              currency: 'INR',
            });
          }
        });
      }
    );

    req.on('error', () => {
      resolve({
        mode: 'demo',
        id: 'order_demo_' + crypto.randomBytes(6).toString('hex'),
        amount: amountPaise,
        currency: 'INR',
      });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve({
        mode: 'demo',
        id: 'order_demo_' + crypto.randomBytes(6).toString('hex'),
        amount: amountPaise,
        currency: 'INR',
      });
    });
    req.write(payload);
    req.end();
  });
}

// ---------------------------------------------------------------------------
// 6. HTTP Utilities & Static File Server
// ---------------------------------------------------------------------------
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '1; mode=block');
}

function sendJson(res, status, data) {
  setSecurityHeaders(res);
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

// ---------------------------------------------------------------------------
// 7. Request Router
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const ip = req.socket.remoteAddress || '127.0.0.1';
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  if (pathname.startsWith('/api/')) {
    if (!checkRateLimit(ip)) {
      return sendJson(res, 429, { error: 'Too many requests. Please try again shortly.' });
    }

    try {
      // GET /api/config
      if (req.method === 'GET' && pathname === '/api/config') {
        return sendJson(res, 200, {
          brand: 'SARATH',
          helpline: '90 4545 0000',
          razorpayConfigured: Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET),
          razorpayKeyId: RAZORPAY_KEY_ID || '',
        });
      }

      // POST /api/auth/send-otp (WhatsApp Linked OTP Primary -> SMS Gateway Fallback)
      if (req.method === 'POST' && pathname === '/api/auth/send-otp') {
        const body = await readJsonBody(req);
        const countryCode = sanitize(body.countryCode || '+91', 8);
        const rawPhone = String(body.phone || '').replace(/\D/g, '');
        if (rawPhone.length !== 10) {
          return sendJson(res, 400, { error: 'Please enter a valid 10-digit mobile number.' });
        }

        const otp = String(crypto.randomInt(100000, 999999));
        const otpHash = crypto.createHmac('sha256', SESSION_SECRET).update(`${rawPhone}:${otp}`).digest('hex');
        const expiresAt = Date.now() + 5 * 60_000;

        db.prepare('UPDATE otp_codes SET used = 1 WHERE phone = ? AND used = 0').run(rawPhone);
        db.prepare('INSERT INTO otp_codes (phone, otp_hash, expires_at, created_at) VALUES (?, ?, ?, ?)')
          .run(rawPhone, otpHash, expiresAt, new Date().toISOString());

        // 1. Primary: Send real OTP from Owner's Linked WhatsApp Number via Baileys
        let delivered = false;
        let channel = 'whatsapp';
        const waState = getBaileysState();
        if (waState.status === 'CONNECTED') {
          const waRes = await sendViaBaileysQueue({
            phone10: rawPhone,
            countryCode,
            textBody: `🚕 *SARATH CABS — Login OTP*\n\nYour 6-digit verification OTP is: *${otp}*\n\nValid for 5 minutes. Do not share this code with anyone.`,
          });
          if (waRes.sent) {
            delivered = true;
            channel = 'whatsapp';
          } else {
            return sendJson(res, 400, { error: waRes.error || 'Could not deliver WhatsApp OTP to this number.' });
          }
        }

        // 2. Fallback: External SMS Gateway if explicitly configured
        if (!delivered) {
          const smsRes = await sendSmsOtpExternal(rawPhone, otp, countryCode);
          if (smsRes.delivered) {
            delivered = true;
            channel = smsRes.channel;
          }
        }

        // 3. Strict Enforcement: Never expose fake/demo OTP when WhatsApp is not linked
        if (!delivered) {
          return sendJson(res, 503, {
            error: 'WhatsApp OTP is not linked yet. Super Admin must link WhatsApp QR in Admin Console to send live OTPs.',
          });
        }

        logAudit('OTP_SENT', ip, { phone: rawPhone, channel, delivered: true });
        console.log(`[SAFARRI OTP] ${countryCode} ${rawPhone} -> Sent via ${channel}`);

        return sendJson(res, 200, {
          ok: true,
          phone: rawPhone,
          countryCode,
          channel,
          delivered: true,
          expiresInSec: 300,
        });
      }

      // POST /api/auth/verify-otp (Savaari Mobile OTP Login — Step 2)
      if (req.method === 'POST' && pathname === '/api/auth/verify-otp') {
        const body = await readJsonBody(req);
        const countryCode = sanitize(body.countryCode || '+91', 8);
        const rawPhone = String(body.phone || '').replace(/\D/g, '');
        const otp = String(body.otp || '').replace(/\D/g, '');

        if (rawPhone.length !== 10 || otp.length !== 6) {
          return sendJson(res, 400, { error: 'Please enter the 6-digit OTP sent to your mobile.' });
        }

        const record = db.prepare('SELECT * FROM otp_codes WHERE phone = ? AND used = 0 ORDER BY id DESC LIMIT 1').get(rawPhone);
        if (!record) {
          return sendJson(res, 400, { error: 'No active OTP found. Please request a new OTP.' });
        }
        if (record.expires_at < Date.now()) {
          db.prepare('UPDATE otp_codes SET used = 1 WHERE id = ?').run(record.id);
          return sendJson(res, 400, { error: 'OTP expired. Please request a new OTP.' });
        }
        if (record.attempts >= 5) {
          db.prepare('UPDATE otp_codes SET used = 1 WHERE id = ?').run(record.id);
          return sendJson(res, 429, { error: 'Too many wrong OTP attempts. Please request a new OTP.' });
        }

        const expectedHash = crypto.createHmac('sha256', SESSION_SECRET).update(`${rawPhone}:${otp}`).digest('hex');
        if (!timingSafeEqualStr(expectedHash, record.otp_hash)) {
          db.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?').run(record.id);
          logAudit('OTP_VERIFY_FAILED', ip, { phone: rawPhone });
          return sendJson(res, 401, { error: 'Invalid OTP. Please check and try again.' });
        }

        // Mark OTP used and upsert user into SQLite users table
        db.prepare('UPDATE otp_codes SET used = 1 WHERE id = ?').run(record.id);
        const now = new Date().toISOString();
        db.prepare(`
          INSERT INTO users (country_code, phone, last_login_at, created_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(phone) DO UPDATE SET last_login_at = excluded.last_login_at
        `).run(countryCode, rawPhone, now, now);

        const user = db.prepare('SELECT id, country_code, phone, name, email, last_login_at FROM users WHERE phone = ?').get(rawPhone);
        const bookings = db.prepare('SELECT * FROM bookings WHERE customer_phone LIKE ? ORDER BY id DESC LIMIT 20').all(`%${rawPhone}%`);
        const token = createUserToken(rawPhone);
        logAudit('CUSTOMER_OTP_LOGIN_OK', ip, { phone: rawPhone });

        return sendJson(res, 200, { ok: true, token, user, bookings });
      }

      // GET /api/auth/me (Customer Session Profile + Bookings)
      if (req.method === 'GET' && pathname === '/api/auth/me') {
        const sess = verifyUserToken(req);
        if (!sess) return sendJson(res, 401, { error: 'Not logged in.' });
        const user = db.prepare('SELECT id, country_code, phone, name, email, last_login_at FROM users WHERE phone = ?').get(sess.phone);
        const bookings = db.prepare('SELECT * FROM bookings WHERE customer_phone LIKE ? ORDER BY id DESC LIMIT 20').all(`%${sess.phone}%`);
        return sendJson(res, 200, { user, bookings });
      }

      // POST /api/admin/login (Super Admin Authentication with 5-Strike Lockout)
      if (req.method === 'POST' && pathname === '/api/admin/login') {
        const strike = adminStrikes.get(ip) || { count: 0, lockedUntil: 0 };
        if (strike.lockedUntil > Date.now()) {
          return sendJson(res, 429, { error: 'Too many failed attempts. Super Admin login locked for 5 minutes.' });
        }
        const body = await readJsonBody(req);
        const email = sanitize(body.email || '', 120).toLowerCase();
        const password = String(body.password || '');

        const okEmail =
          timingSafeEqualStr(email, SUPER_ADMIN_EMAIL.toLowerCase()) ||
          timingSafeEqualStr(email, 'sarath') ||
          timingSafeEqualStr(email, 'admin@sarath') ||
          timingSafeEqualStr(email, 'admin@sarath.in') ||
          timingSafeEqualStr(email, 'admin@sarath.com');
        const normalizedPass = password.trim().replace(/\s+@/, '@');
        const okPass =
          timingSafeEqualStr(password, SUPER_ADMIN_PASS) ||
          timingSafeEqualStr(normalizedPass, SUPER_ADMIN_PASS);

        if (!okEmail || !okPass) {
          strike.count += 1;
          if (strike.count >= 5) {
            strike.lockedUntil = Date.now() + 5 * 60_000;
            strike.count = 0;
          }
          adminStrikes.set(ip, strike);
          logAudit('SUPER_ADMIN_LOGIN_FAILED', ip, { email });
          return sendJson(res, 401, { error: 'Invalid Super Admin credentials.' });
        }

        adminStrikes.delete(ip);
        const token = createAdminToken(SUPER_ADMIN_EMAIL);
        logAudit('SUPER_ADMIN_LOGIN_OK', ip, { email: SUPER_ADMIN_EMAIL });
        return sendJson(res, 200, {
          token,
          admin: { email: 'sarath', role: 'SUPER_ADMIN', name: 'Sarath Super Admin' },
        });
      }

      // GET /api/locations (Public: Live Super Admin Managed Cities & Airports)
      if (req.method === 'GET' && pathname === '/api/locations') {
        const locations = db.prepare('SELECT id, name, loc_type, region, created_at FROM service_locations ORDER BY id DESC').all();
        return sendJson(res, 200, { locations });
      }

      // POST /api/admin/locations (Super Admin: Add New Service City or Airport)
      if (req.method === 'POST' && pathname === '/api/admin/locations') {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });
        const body = await readJsonBody(req);
        const name = sanitize(body.name, 120);
        const locType = body.locType === 'airport' ? 'airport' : 'city';
        const region = sanitize(body.region || 'India', 80) || 'India';
        if (!name || name.length < 2) {
          return sendJson(res, 400, { error: 'Please enter a valid city or airport name.' });
        }
        db.prepare('INSERT OR REPLACE INTO service_locations (name, loc_type, region, created_at) VALUES (?, ?, ?, ?)')
          .run(name, locType, region, new Date().toISOString());
        logAudit('ADMIN_ADD_LOCATION', ip, { name, locType, region });
        const locations = db.prepare('SELECT id, name, loc_type, region, created_at FROM service_locations ORDER BY id DESC').all();
        return sendJson(res, 201, { ok: true, locations });
      }

      // DELETE /api/admin/locations/:id (Super Admin: Remove Location)
      if (req.method === 'DELETE' && pathname.startsWith('/api/admin/locations/')) {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });
        const id = Number(decodeURIComponent(pathname.slice('/api/admin/locations/'.length)));
        if (!Number.isFinite(id)) return sendJson(res, 400, { error: 'Invalid location ID.' });
        db.prepare('DELETE FROM service_locations WHERE id = ?').run(id);
        logAudit('ADMIN_DELETE_LOCATION', ip, { id });
        return sendJson(res, 200, { ok: true });
      }

      // GET /api/admin/dashboard (Super Admin Protected)
      if (req.method === 'GET' && pathname === '/api/admin/dashboard') {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });

        const bookings = db.prepare('SELECT * FROM bookings ORDER BY id DESC LIMIT 100').all();
        const inquiries = db.prepare('SELECT * FROM inquiries ORDER BY id DESC LIMIT 50').all();
        const users = db.prepare('SELECT id, country_code, phone, name, email, last_login_at, created_at FROM users ORDER BY id DESC LIMIT 100').all();
        const coupons = db.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all();
        const locations = db.prepare('SELECT id, name, loc_type, region, created_at FROM service_locations ORDER BY id DESC').all();
        const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 40').all();

        const totalRevenue = bookings
          .filter((b) => b.payment_status !== 'CANCELLED')
          .reduce((sum, b) => sum + Number(b.total_fare || 0), 0);

        const byTripType = { oneWay: { count: 0, rev: 0 }, roundTrip: { count: 0, rev: 0 }, local: { count: 0, rev: 0 }, airport: { count: 0, rev: 0 } };
        const byStatus = { CONFIRMED: 0, DRIVER_ASSIGNED: 0, COMPLETED: 0, CANCELLED: 0 };
        const byDayMap = new Map();
        for (const b of bookings) {
          const tt = byTripType[b.trip_type] ? b.trip_type : 'oneWay';
          byTripType[tt].count += 1;
          if (b.payment_status !== 'CANCELLED') byTripType[tt].rev += Number(b.total_fare || 0);
          if (b.payment_status === 'CANCELLED') byStatus.CANCELLED += 1;
          else if (b.payment_status === 'COMPLETED') byStatus.COMPLETED += 1;
          else if (b.payment_status === 'DRIVER_ASSIGNED') byStatus.DRIVER_ASSIGNED += 1;
          else byStatus.CONFIRMED += 1;

          const dayKey = String(b.created_at || '').slice(0, 10) || 'Today';
          const prev = byDayMap.get(dayKey) || { day: dayKey, count: 0, rev: 0 };
          prev.count += 1;
          if (b.payment_status !== 'CANCELLED') prev.rev += Number(b.total_fare || 0);
          byDayMap.set(dayKey, prev);
        }
        const byDay = Array.from(byDayMap.values()).slice(0, 7).reverse();

        const smsCfg = getActiveSmsConfig();
        return sendJson(res, 200, {
          kpis: {
            totalBookings: bookings.length,
            totalRevenue,
            totalUsers: users.length,
            totalInquiries: inquiries.length,
            fleetCount: FLEET.length,
            locationsCount: locations.length,
          },
          analytics: { byTripType, byStatus, byDay },
          smsGateway: {
            provider: smsCfg.provider,
            configured: smsCfg.provider !== 'none' && Boolean(smsCfg.api_key),
            fromNumber: smsCfg.from_number || '',
          },
          bookings,
          users,
          coupons,
          locations,
          inquiries,
          fleet: FLEET,
          auditLogs,
        });
      }

      // POST /api/admin/fleet (Add New Car to Fleet)
      if (req.method === 'POST' && pathname === '/api/admin/fleet') {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });

        const body = await readJsonBody(req);
        const name = sanitize(body.name || '', 80);
        const seats = sanitize(body.seats || '4 seater AC Cab', 40);
        const bags = sanitize(body.bags || '3 bags', 30);
        const badge = sanitize(body.badge || 'exact model', 24);
        const image = sanitize(body.image || '/assets/car-sedan.jpg', 200);
        const fuelsArr = String(body.fuels || 'CNG,Diesel').split(',').map((f) => sanitize(f, 16)).filter(Boolean);
        const ratePerKm = Number(body.ratePerKm || 16);
        const postLimitRate = Number(body.postLimitRate || Math.round(ratePerKm + 3));
        const discountPct = Number(body.discountPct || 15);
        const carrierFee = Number(body.carrierFee || 199);
        const localBase8h = Number(body.localBase8h || 2299);
        const airportBase = Number(body.airportBase || 1199);

        if (!name || Number.isNaN(ratePerKm) || ratePerKm < 8) {
          return sendJson(res, 400, { error: 'Please provide valid car name and rate per km (>= 8).' });
        }

        const id = 'car_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 18) + '_' + crypto.randomBytes(2).toString('hex');
        const mrpMultiplier = Number((1 / Math.max(0.4, 1 - discountPct / 100)).toFixed(3));
        const carObj = {
          id, name, badge, rating: '4.9', seats, bags, image,
          fuels: fuelsArr.length ? fuelsArr : ['Diesel'],
          ratePerKm, postLimitRate, mrpMultiplier, discountPct, carrierFee, localBase8h, airportBase, custom: true,
        };

        db.prepare(`
          INSERT INTO fleet_vehicles (
            id, name, badge, rating, seats, bags, image, fuels, rate_per_km, post_limit_rate,
            mrp_multiplier, discount_pct, carrier_fee, local_base_8h, airport_base, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          id, name, badge, '4.9', seats, bags, image, carObj.fuels.join(','), ratePerKm, postLimitRate,
          mrpMultiplier, discountPct, carrierFee, localBase8h, airportBase, new Date().toISOString()
        );
        FLEET.push(carObj);
        logAudit('ADMIN_CAR_ADDED', ip, { id, name, ratePerKm });
        return sendJson(res, 201, { ok: true, car: carObj });
      }

      // DELETE /api/admin/fleet/:id
      if (req.method === 'DELETE' && pathname.startsWith('/api/admin/fleet/')) {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });
        const carId = sanitize(pathname.split('/')[4] || '', 40);
        const idx = FLEET.findIndex((c) => c.id === carId);
        if (idx === -1) return sendJson(res, 404, { error: 'Vehicle not found.' });
        if (FLEET.length <= 1) return sendJson(res, 400, { error: 'Cannot delete the last vehicle in fleet.' });
        FLEET.splice(idx, 1);
        db.prepare('DELETE FROM fleet_vehicles WHERE id = ?').run(carId);
        db.prepare('DELETE FROM fleet_rates WHERE car_id = ?').run(carId);
        logAudit('ADMIN_CAR_DELETED', ip, { carId });
        return sendJson(res, 200, { ok: true, carId });
      }

      // PATCH /api/admin/bookings/:code/assign-driver
      if (req.method === 'PATCH' && pathname.startsWith('/api/admin/bookings/') && pathname.endsWith('/assign-driver')) {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });
        const code = sanitize(pathname.split('/')[4] || '', 30);
        const body = await readJsonBody(req);
        const driverName = sanitize(body.driverName || '', 80);
        const driverPhone = sanitize(body.driverPhone || '', 20);
        const cabNumber = sanitize(body.cabNumber || '', 30).toUpperCase();
        if (!driverName || !driverPhone || !cabNumber) {
          return sendJson(res, 400, { error: 'Driver name, driver phone, and cab number are required.' });
        }
        const row = db.prepare('SELECT * FROM bookings WHERE booking_code = ?').get(code);
        if (!row) return sendJson(res, 404, { error: 'Booking not found.' });
        db.prepare('UPDATE bookings SET driver_name = ?, driver_phone = ?, cab_number = ?, payment_status = ? WHERE booking_code = ?')
          .run(driverName, driverPhone, cabNumber, 'DRIVER_ASSIGNED', code);

        if (getBaileysState().status === 'CONNECTED' && row.customer_phone) {
          void sendViaBaileysQueue({
            phone10: row.customer_phone,
            textBody: `🚕 *SAFARRI CABS — Chauffeur Assigned!*\n\nBooking ID: *${code}*\nDriver: *${driverName}*\nDriver Phone: *${driverPhone}*\nCab Number: *${cabNumber}*\nVehicle: ${row.car_name}\n\nHave a safe & pleasant journey!`,
          });
        }
        logAudit('ADMIN_DRIVER_ASSIGNED', ip, { code, driverName, cabNumber });
        return sendJson(res, 200, { ok: true, bookingCode: code, driverName, driverPhone, cabNumber });
      }

      // POST /api/admin/coupons
      if (req.method === 'POST' && pathname === '/api/admin/coupons') {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });
        const body = await readJsonBody(req);
        const code = sanitize(body.code || '', 24).toUpperCase().replace(/[^A-Z0-9]/g, '');
        const type = body.type === 'percent' ? 'percent' : 'flat';
        const value = Number(body.value || 0);
        const minFare = Number(body.minFare || 800);
        const label = sanitize(body.label || (type === 'percent' ? `${value}% OFF` : `₹${value} OFF`), 80);
        if (!code || value <= 0) return sendJson(res, 400, { error: 'Enter a valid coupon code and discount value.' });
        db.prepare('INSERT OR REPLACE INTO coupons (code, type, value, min_fare, max_discount, label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(code, type, value, minFare, type === 'percent' ? 500 : value, label, new Date().toISOString());
        logAudit('ADMIN_COUPON_SAVED', ip, { code, type, value });
        return sendJson(res, 201, { ok: true, code });
      }

      // DELETE /api/admin/coupons/:code
      if (req.method === 'DELETE' && pathname.startsWith('/api/admin/coupons/')) {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });
        const code = sanitize(pathname.split('/')[4] || '', 24).toUpperCase();
        db.prepare('DELETE FROM coupons WHERE code = ?').run(code);
        logAudit('ADMIN_COUPON_DELETED', ip, { code });
        return sendJson(res, 200, { ok: true, code });
      }

      // GET /api/admin/whatsapp/status
      if (req.method === 'GET' && pathname === '/api/admin/whatsapp/status') {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });
        return sendJson(res, 200, getBaileysState());
      }

      // POST /api/admin/whatsapp/connect
      if (req.method === 'POST' && pathname === '/api/admin/whatsapp/connect') {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });
        const body = await readJsonBody(req);
        const st = await startBaileysSession({ wipeExisting: Boolean(body.fresh) });
        logAudit('ADMIN_WHATSAPP_CONNECT', ip, { status: st.status });
        return sendJson(res, 200, st);
      }

      // POST /api/admin/whatsapp/disconnect
      if (req.method === 'POST' && pathname === '/api/admin/whatsapp/disconnect') {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });
        const st = await disconnectBaileysSession();
        logAudit('ADMIN_WHATSAPP_DISCONNECT', ip, {});
        return sendJson(res, 200, st);
      }

      // POST /api/admin/sms-config (Super Admin Live SMS Gateway Setup)
      if (req.method === 'POST' && pathname === '/api/admin/sms-config') {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });

        const body = await readJsonBody(req);
        const provider = ['none', 'fast2sms', 'twofactor', 'msg91', 'twilio'].includes(body.provider) ? body.provider : 'none';
        const apiKey = sanitize(body.apiKey || '', 200);
        const extraId = sanitize(body.extraId || '', 120);
        const fromNumber = sanitize(body.fromNumber || '', 30);

        db.prepare(`
          INSERT INTO sms_config (id, provider, api_key, extra_id, from_number, updated_at)
          VALUES (1, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            provider = excluded.provider,
            api_key = excluded.api_key,
            extra_id = excluded.extra_id,
            from_number = excluded.from_number,
            updated_at = excluded.updated_at
        `).run(provider, apiKey, extraId, fromNumber, new Date().toISOString());

        logAudit('ADMIN_SMS_GATEWAY_UPDATED', ip, { provider });
        return sendJson(res, 200, { ok: true, provider, configured: provider !== 'none' && Boolean(apiKey) });
      }

      // POST /api/coupons/validate
      if (req.method === 'POST' && pathname === '/api/coupons/validate') {
        const body = await readJsonBody(req);
        const resCoupon = applyCoupon(body.code, Number(body.subtotal || 0));
        return sendJson(res, resCoupon.valid ? 200 : 400, resCoupon);
      }

      // POST /api/bookings/:code/cancel (Customer Free Cancellation)
      if (req.method === 'POST' && pathname.startsWith('/api/bookings/') && pathname.endsWith('/cancel')) {
        const sess = verifyUserToken(req);
        if (!sess) return sendJson(res, 401, { error: 'Please login with your mobile OTP to cancel a booking.' });
        const code = sanitize(pathname.split('/')[3] || '', 30);
        const row = db.prepare('SELECT * FROM bookings WHERE booking_code = ?').get(code);
        if (!row) return sendJson(res, 404, { error: 'Booking not found.' });
        if (!String(row.customer_phone || '').includes(sess.phone)) {
          return sendJson(res, 403, { error: 'You can only cancel your own bookings.' });
        }
        if (row.payment_status === 'COMPLETED' || row.payment_status === 'CANCELLED') {
          return sendJson(res, 400, { error: `Booking is already ${row.payment_status}.` });
        }
        db.prepare('UPDATE bookings SET payment_status = ? WHERE booking_code = ?').run('CANCELLED', code);
        logAudit('CUSTOMER_BOOKING_CANCELLED', ip, { code, phone: sess.phone });
        return sendJson(res, 200, { ok: true, bookingCode: code, status: 'CANCELLED' });
      }

      // PATCH /api/admin/bookings/:code/status
      if (req.method === 'PATCH' && pathname.startsWith('/api/admin/bookings/') && pathname.endsWith('/status')) {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });

        const code = sanitize(pathname.split('/')[4] || '', 30);
        const body = await readJsonBody(req);
        const allowed = ['CONFIRMED_PAY_LATER', 'PAID', 'DRIVER_ASSIGNED', 'COMPLETED', 'CANCELLED'];
        const nextStatus = sanitize(body.status || '', 30);
        if (!allowed.includes(nextStatus)) {
          return sendJson(res, 400, { error: 'Invalid booking status.' });
        }
        const info = db.prepare('UPDATE bookings SET payment_status = ? WHERE booking_code = ?').run(nextStatus, code);
        if (!info.changes) return sendJson(res, 404, { error: 'Booking not found.' });
        logAudit('ADMIN_BOOKING_STATUS', ip, { code, nextStatus });
        return sendJson(res, 200, { ok: true, bookingCode: code, status: nextStatus });
      }

      // PATCH /api/admin/fleet/:id
      if (req.method === 'PATCH' && pathname.startsWith('/api/admin/fleet/')) {
        const admin = verifyAdminToken(req);
        if (!admin) return sendJson(res, 401, { error: 'Super Admin authentication required.' });

        const carId = sanitize(pathname.split('/')[4] || '', 30);
        const car = FLEET.find((c) => c.id === carId);
        if (!car) return sendJson(res, 404, { error: 'Fleet category not found.' });

        const body = await readJsonBody(req);
        if (typeof body.ratePerKm === 'number' && body.ratePerKm >= 8 && body.ratePerKm <= 100) {
          car.ratePerKm = Number(body.ratePerKm.toFixed(2));
        }
        if (typeof body.discountPct === 'number' && body.discountPct >= 0 && body.discountPct <= 60) {
          car.discountPct = Math.round(body.discountPct);
        }
        db.prepare(`
          INSERT INTO fleet_rates (car_id, rate_per_km, discount_pct, updated_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(car_id) DO UPDATE SET
            rate_per_km = excluded.rate_per_km,
            discount_pct = excluded.discount_pct,
            updated_at = excluded.updated_at
        `).run(car.id, car.ratePerKm, car.discountPct, new Date().toISOString());
        logAudit('ADMIN_FLEET_UPDATED', ip, { carId, ratePerKm: car.ratePerKm, discountPct: car.discountPct });
        return sendJson(res, 200, { ok: true, car });
      }

      // POST /api/search-cabs
      if (req.method === 'POST' && pathname === '/api/search-cabs') {
        const body = await readJsonBody(req);
        const tripType = ['oneWay', 'roundTrip', 'local', 'airport'].includes(body.tripType)
          ? body.tripType
          : 'oneWay';
        const fromCity = sanitize(body.fromCity || 'Bangalore, Karnataka', 100);
        const toCity = sanitize(body.toCity || 'Mysore, Karnataka', 100);
        const localPackage = sanitize(body.localPackage || '8 hrs | 80 km', 40);
        const pickupDate = sanitize(body.pickupDate || '', 20);
        const returnDate = sanitize(body.returnDate || '', 20);

        const quotes = computeVehicleQuotes({
          tripType,
          fromCity,
          toCity,
          localPackage,
          pickupDate,
          returnDate,
        });

        return sendJson(res, 200, { tripType, fromCity, toCity, localPackage, quotes });
      }

      // POST /api/bookings
      if (req.method === 'POST' && pathname === '/api/bookings') {
        const body = await readJsonBody(req);
        const tripType = ['oneWay', 'roundTrip', 'local', 'airport'].includes(body.tripType)
          ? body.tripType
          : 'oneWay';
        const fromCity = sanitize(body.fromCity, 120);
        const toCity = sanitize(body.toCity || '', 120);
        const pickupDate = sanitize(body.pickupDate, 24);
        const returnDate = sanitize(body.returnDate || '', 24);
        const pickupTime = sanitize(body.pickupTime, 24);
        const localPackage = sanitize(body.localPackage || '', 40);
        const airportDirection = sanitize(body.airportDirection || '', 40);
        const carId = sanitize(body.carId, 30);
        const fuelType = sanitize(body.fuelType || 'Diesel', 20);
        const luggageCarrier = Boolean(body.luggageCarrier);
        const customerName = sanitize(body.customerName, 100);
        const customerEmail = sanitize(body.customerEmail, 120);
        const customerPhone = sanitize(body.customerPhone, 20);
        const pickupAddress = sanitize(body.pickupAddress, 240);
        const paymentMode = body.paymentMode === 'RAZORPAY' ? 'RAZORPAY' : 'PAY_LATER';

        if (!fromCity || !pickupDate || !pickupTime || !customerName || !customerEmail || !pickupAddress) {
          return sendJson(res, 400, { error: 'Please complete all required passenger and trip fields.' });
        }
        if (!isValidPhone(customerPhone)) {
          return sendJson(res, 400, { error: 'Please enter a valid 10-digit mobile number.' });
        }

        const quotes = computeVehicleQuotes({
          tripType,
          fromCity,
          toCity,
          localPackage,
          pickupDate,
          returnDate,
        });
        const chosen = quotes.find((q) => q.id === carId);
        if (!chosen) return sendJson(res, 400, { error: 'Invalid vehicle selection.' });

        const carrierFee = luggageCarrier ? chosen.carrierFee : 0;
        const subtotal = chosen.baseFare + chosen.taxes + carrierFee;
        const couponRes = body.couponCode ? applyCoupon(body.couponCode, subtotal) : { valid: false, discount: 0, code: '' };
        const discountAmount = couponRes.valid ? couponRes.discount : 0;
        const totalFare = Math.max(1, subtotal - discountAmount);
        const bookingCode = 'SFR' + Date.now().toString().slice(-6) + crypto.randomInt(10, 99);

        let razorpayOrder = null;
        if (paymentMode === 'RAZORPAY') {
          razorpayOrder = await createRazorpayOrderApi(totalFare * 100, bookingCode);
        }

        const paymentStatus = paymentMode === 'PAY_LATER' ? 'CONFIRMED_PAY_LATER' : 'AWAITING_PAYMENT';

        db.prepare(`
          INSERT INTO bookings (
            booking_code, trip_type, from_city, to_city, pickup_date, return_date,
            pickup_time, local_package, airport_direction, car_id, car_name, fuel_type,
            luggage_carrier, distance_km, base_fare, taxes, carrier_fee, total_fare,
            customer_name, customer_email, customer_phone, pickup_address,
            payment_mode, payment_status, razorpay_order_id, coupon_code, discount_amount, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          bookingCode, tripType, fromCity, toCity, pickupDate, returnDate,
          pickupTime, localPackage, airportDirection, chosen.id, chosen.name, fuelType,
          luggageCarrier ? 1 : 0, chosen.distanceKm, chosen.baseFare, chosen.taxes, carrierFee, totalFare,
          customerName, customerEmail, customerPhone, pickupAddress,
          paymentMode, paymentStatus, razorpayOrder ? razorpayOrder.id : null, couponRes.code, discountAmount, new Date().toISOString()
        );

        logAudit('BOOKING_CREATED', ip, { bookingCode, paymentMode, totalFare });

        // Auto-send WhatsApp Booking Receipt if Owner WhatsApp is linked
        if (getBaileysState().status === 'CONNECTED') {
          void sendViaBaileysQueue({
            phone10: customerPhone,
            textBody: `🚕 *SARATH CABS — Booking Confirmed!*\n\nBooking ID: *${bookingCode}*\nVehicle: ${chosen.name} (${fuelType})\nRoute: ${fromCity}${toCity ? ' → ' + toCity : ''}\nPickup: ${pickupDate} at ${pickupTime}\nTotal Fare: *₹${totalFare}*\nStatus: ${paymentStatus}\n\nThank you for riding with Sarath! Helpline: 90 4545 0000`,
          });
        }

        return sendJson(res, 201, {
          bookingCode,
          carName: chosen.name,
          fuelType,
          distanceKm: chosen.distanceKm,
          baseFare: chosen.baseFare,
          taxes: chosen.taxes,
          carrierFee,
          totalFare,
          paymentMode,
          paymentStatus,
          razorpayOrder,
          razorpayKeyId: RAZORPAY_KEY_ID || '',
        });
      }

      // POST /api/razorpay/verify
      if (req.method === 'POST' && pathname === '/api/razorpay/verify') {
        const body = await readJsonBody(req);
        const bookingCode = sanitize(body.bookingCode, 30);
        const orderId = sanitize(body.razorpay_order_id, 80);
        const paymentId = sanitize(body.razorpay_payment_id, 80);
        const signature = sanitize(body.razorpay_signature, 160);

        const row = db.prepare('SELECT * FROM bookings WHERE booking_code = ?').get(bookingCode);
        if (!row) return sendJson(res, 404, { error: 'Booking not found.' });

        if (orderId.startsWith('order_demo_') || !RAZORPAY_KEY_SECRET) {
          db.prepare('UPDATE bookings SET payment_status = ?, razorpay_payment_id = ? WHERE booking_code = ?')
            .run('PAID_DEMO', paymentId || ('pay_demo_' + crypto.randomBytes(5).toString('hex')), bookingCode);
          logAudit('RAZORPAY_VERIFIED_DEMO', ip, { bookingCode });
          return sendJson(res, 200, { verified: true, bookingCode, paymentStatus: 'PAID_DEMO' });
        }

        const expected = crypto
          .createHmac('sha256', RAZORPAY_KEY_SECRET)
          .update(`${orderId}|${paymentId}`)
          .digest('hex');

        const valid = timingSafeEqualStr(signature, expected);
        if (!valid) {
          logAudit('RAZORPAY_VERIFY_FAILED', ip, { bookingCode });
          return sendJson(res, 400, { verified: false, error: 'Payment signature verification failed.' });
        }

        db.prepare('UPDATE bookings SET payment_status = ?, razorpay_payment_id = ? WHERE booking_code = ?')
          .run('PAID', paymentId, bookingCode);
        logAudit('RAZORPAY_VERIFIED', ip, { bookingCode, paymentId });
        return sendJson(res, 200, { verified: true, bookingCode, paymentStatus: 'PAID' });
      }

      // GET /api/bookings
      if (req.method === 'GET' && pathname === '/api/bookings') {
        const phone = sanitize(urlObj.searchParams.get('phone') || '', 20);
        const code = sanitize(urlObj.searchParams.get('code') || '', 30);
        let rows = [];
        if (code) {
          rows = db.prepare('SELECT * FROM bookings WHERE booking_code = ? ORDER BY id DESC LIMIT 10').all(code);
        } else if (phone) {
          rows = db.prepare('SELECT * FROM bookings WHERE customer_phone LIKE ? ORDER BY id DESC LIMIT 10').all(`%${phone}%`);
        } else {
          rows = db.prepare('SELECT booking_code, trip_type, from_city, to_city, pickup_date, car_name, total_fare, payment_status, created_at FROM bookings ORDER BY id DESC LIMIT 10').all();
        }
        return sendJson(res, 200, { bookings: rows });
      }

      // POST /api/inquiries
      if (req.method === 'POST' && pathname === '/api/inquiries') {
        const body = await readJsonBody(req);
        const name = sanitize(body.name, 100);
        const email = sanitize(body.email, 120);
        const phone = sanitize(body.phone, 20);
        const topic = sanitize(body.topic || 'General Inquiry', 60);
        const message = sanitize(body.message, 600);

        if (!name || !email || !message) {
          return sendJson(res, 400, { error: 'Please fill in name, email, and message.' });
        }

        db.prepare('INSERT INTO inquiries (name, email, phone, topic, message, created_at) VALUES (?, ?, ?, ?, ?, ?)')
          .run(name, email, phone, topic, message, new Date().toISOString());

        logAudit('INQUIRY_SUBMITTED', ip, { topic, email });
        return sendJson(res, 201, { ok: true, message: 'Thank you! Our 24x7 travel desk will reach out shortly.' });
      }

      return sendJson(res, 404, { error: 'API endpoint not found' });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Bad request' });
    }
  }

  // Static File Serving with Path Traversal Lock
  const safePath = pathname === '/' || pathname === '/select_cars' || pathname === '/admin' ? '/index.html' : pathname;
  const resolved = path.resolve(PUBLIC_DIR, '.' + safePath);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
    const ext = path.extname(resolved).toLowerCase();
    setSecurityHeaders(res);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    return fs.createReadStream(resolved).pipe(res);
  }

  const indexHtml = path.join(PUBLIC_DIR, 'index.html');
  setSecurityHeaders(res);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  return fs.createReadStream(indexHtml).pipe(res);
});

const HOST = process.env.HOST || '0.0.0.0';
server.listen(PORT, HOST, () => {
  console.log(`Savaari Cabs server running at http://${HOST}:${PORT}`);
  initBaileysIfPreviouslyLinked();
});
