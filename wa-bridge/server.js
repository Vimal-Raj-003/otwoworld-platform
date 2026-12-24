const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');
const pino = require('pino');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3457;
const AUTH_DIR = path.join(__dirname, 'auth_session');
if (!fs.existsSync(AUTH_DIR)) fs.mkdirSync(AUTH_DIR, { recursive: true });

// Keep bridge alive on transient Baileys retry/ack errors
process.on('unhandledRejection', (err) => {
  console.warn('[WA-BRIDGE] Ignored transient rejection:', err?.message || err);
});
process.on('uncaughtException', (err) => {
  console.warn('[WA-BRIDGE] Ignored transient exception:', err?.message || err);
});

let sock = null;
let state = 'initializing'; // initializing | qr_ready | connected | disconnected
let qrDataUrl = null;
let linkedJid = null;
let linkedNumber = '+919943200746';

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return '91' + digits;
  return digits;
}

async function startWhatsApp() {
  try {
    state = 'initializing';
    const { state: authState, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    let version;
    try {
      const v = await fetchLatestBaileysVersion();
      version = v.version;
    } catch (_) {
      version = undefined;
    }

    sock = makeWASocket({
      version,
      auth: authState,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: false,
      browser: ['Otwo World Admin', 'Chrome', '1.0.0']
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        try {
          qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
          state = 'qr_ready';
          console.log('[WA-BRIDGE] Fresh QR Code ready for scanning!');
        } catch (err) {
          console.error('[WA-BRIDGE] QR render error:', err.message);
        }
      }

      if (connection === 'open') {
        state = 'connected';
        qrDataUrl = null;
        linkedJid = sock.user?.id || null;
        if (linkedJid) {
          linkedNumber = '+' + linkedJid.split(':')[0].split('@')[0];
        }
        console.log('[WA-BRIDGE] Connected! Linked number:', linkedNumber);
      }

      if (connection === 'close') {
        const code = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = code !== DisconnectReason.loggedOut;
        state = 'disconnected';
        qrDataUrl = null;
        console.log('[WA-BRIDGE] Closed. code=', code, 'reconnect=', shouldReconnect);
        if (shouldReconnect) {
          setTimeout(startWhatsApp, 3000);
        } else {
          // Clear logged out session so fresh QR can be scanned
          try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch (_) {}
          fs.mkdirSync(AUTH_DIR, { recursive: true });
          setTimeout(startWhatsApp, 1500);
        }
      }
    });
  } catch (err) {
    console.error('[WA-BRIDGE] Startup error:', err.message);
    state = 'disconnected';
    setTimeout(startWhatsApp, 4000);
  }
}

app.get('/status', (req, res) => {
  res.json({
    ok: true,
    state,
    connected: state === 'connected',
    linkedNumber,
    hasQr: Boolean(qrDataUrl)
  });
});

app.get('/qr', (req, res) => {
  res.json({
    ok: true,
    state,
    connected: state === 'connected',
    linkedNumber,
    qrDataUrl
  });
});

app.post('/logout', async (req, res) => {
  try {
    if (sock) await sock.logout();
  } catch (_) {}
  try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch (_) {}
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  qrDataUrl = null;
  linkedJid = null;
  state = 'initializing';
  setTimeout(startWhatsApp, 1000);
  res.json({ ok: true });
});

app.post('/send', async (req, res) => {
  const { phone, message } = req.body || {};
  if (state !== 'connected' || !sock) {
    return res.status(503).json({
      ok: false,
      error: 'WhatsApp is not linked yet. Open Super Admin → Connect Free WhatsApp QR and scan with 9943200746.'
    });
  }
  const normalized = normalizePhone(phone);
  if (normalized.length < 10) {
    return res.status(400).json({ ok: false, error: 'Invalid recipient phone number.' });
  }
  try {
    let jid = `${normalized}@s.whatsapp.net`;
    try {
      const check = await sock.onWhatsApp(normalized);
      if (Array.isArray(check) && check[0]?.jid) {
        jid = check[0].jid;
        console.log(`[WA-BRIDGE] Resolved JID via onWhatsApp: ${jid} (exists=${check[0].exists})`);
      }
    } catch (chkErr) {
      console.warn('[WA-BRIDGE] onWhatsApp check skipped:', chkErr?.message);
    }

    const result = await sock.sendMessage(jid, { text: String(message || '') });
    console.log(`[WA-BRIDGE] Sent message from ${linkedNumber} to ${jid} (msgId=${result?.key?.id})`);
    res.json({ ok: true, from: linkedNumber, to: jid, messageId: result?.key?.id || null });
  } catch (err) {
    console.error('[WA-BRIDGE] Send failed:', err?.message, err?.output || '', err?.data || '');
    res.status(500).json({ ok: false, error: err?.message || 'Send failed', details: err?.output || null });
  }
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`\n========================================`);
  console.log(` Otwo World WhatsApp QR Bridge`);
  console.log(` Bridge URL : http://127.0.0.1:${PORT}`);
  console.log(` Target Num : +919943200746`);
  console.log(`========================================\n`);
  startWhatsApp();
});
