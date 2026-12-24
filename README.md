# Otwo World — Motorbike Expeditions Platform

Modern full-stack web platform for **Otwo World** featuring:
- **Backend:** Rust (`Axum` + `Tokio` + `rusqlite` SQLite + Razorpay server-side HMAC-SHA256 verification)
- **Frontend:** Clean zero-Elementor HTML5 + CSS3 + Vanilla JS (`Montserrat` + `Inter`, Otwo World brand palette `#141414` / `#EDC100` / `#FFFFFF`) across all 19 pages
- **Booking & Quote Builder (`/booking`):** Interactive duration slider, departure city, riding style, motorcycle & stay options, itemized Quote Proposal modal (PDF print + WhatsApp share), and mandatory customer WhatsApp OTP login
- **Super Admin Panel (`/admin`):** Pill-tab management for Trips & Places CRUD, Bookings, Quotes, Customer Logins, WhatsApp QR link status, OTP Logs, and Contact Enquiries
- **WhatsApp OTP Bridge (`wa-bridge/`):** Baileys v7 QR bridge for sending live 6-digit OTPs from the linked WhatsApp number

## Local Setup

### 1. Run Rust Backend (`http://localhost:3456`)
```bash
cargo build --release
./target/release/otwoworld-server
```

### 2. Run WhatsApp QR Bridge (`http://127.0.0.1:3457`)
```bash
cd wa-bridge
npm install
node server.js
```

### 3. Open in Browser
- Website: `http://localhost:3456`
- Booking & Quote Builder: `http://localhost:3456/booking`
- Super Admin: `http://localhost:3456/admin`
