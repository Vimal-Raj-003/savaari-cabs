# SAVAARI — Full-Stack Intercity, Local & Airport Cab Booking Platform

A complete, production-ready full-stack cab rental & travel booking platform built with **Node.js (v24 ESM + built-in `node:sqlite`)**, **Razorpay Checkout**, **Baileys WhatsApp OTP & Dispatch Gateway**, and a **Super Admin Analytics Console**.

## Highlights
- **Dynamic 4-Tab Hero**: One Way (animated Yellow Taxi), Round Trip (golden-hour SUV mountain highway), Local Hourly Cabs, and Airport Transfers.
- **Complete Savaari Booking Flow**: `/select_cars` 5-vehicle fleet comparison → 2-column `/booking` checkout with 3 payment tiers (`₹0`, `25%`, `100%`), 5 add-ons, promo coupons, live Razorpay Checkout, and printable Confirmation Slip.
- **Full Sub-Pages**: Char Dham Yatra 2026 (`1/2/4 Dhams`, 2026 temple dates, fare tables & 10 FAQs), Tempo Travellers & Minibuses, Corporate & Travel Agent, Blog, Download Mobile App (scannable QR), About Us (3 tabs), Media Coverage, Careers, and Contact Us.
- **Interactive Peeking Cat Mascot Chatbot**: Live mouse-tracking eyes, blinking, eye-roll & blep reactions + instant Q&A assistant.
- **SQLite Backend + Security Shield**: 9 tables (`users`, `otp_codes`, `bookings`, `fleet_rates`, `fleet_vehicles`, `coupons`, `inquiries`, `sms_config`, `audit_logs`), HMAC-signed tokens, and live WhatsApp OTP login.
- **Super Admin Console**: Revenue & Trip Analytics charts, Live Bookings & Driver Dispatch (auto-WhatsApp notification), Fleet CRUD, Coupons CRUD, WhatsApp QR linking, CSV export, and Audit Logs.

## Quick Start
```bash
cp .env.example .env
# Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env
node server.mjs
```
Open **http://localhost:3070/**.
