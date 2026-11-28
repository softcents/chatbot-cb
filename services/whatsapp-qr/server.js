const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const QRCode = require('qrcode');
const pino = require('pino');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  delay,
} = require('@whiskeysockets/baileys');

const app = express();
const PORT = process.env.PORT || 3005;
const WEBHOOK_URL = process.env.LARAVEL_WEBHOOK_URL || 'http://127.0.0.1/api/webhooks/whatsapp-qr';
const LARAVEL_HOST = process.env.LARAVEL_HOST || 'cb.softcents.com';
const SESSIONS_DIR = path.join(__dirname, 'auth_sessions');

if (!fs.existsSync(SESSIONS_DIR)) {
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

app.use(cors());
app.use(express.json({ limit: '25mb' }));

// Active in-memory session manager
const activeSessions = new Map();

async function sendLaravelWebhook(payload) {
  try {
    await axios.post(WEBHOOK_URL, payload, {
      headers: {
        'Content-Type': 'application/json',
        'Host': LARAVEL_HOST,
        'User-Agent': 'WhatsApp-QR-Service/1.0',
      },
      timeout: 10000,
    });
  } catch (err) {
    console.error(`[Webhook Error] Failed to send webhook to Laravel: ${err.message}`);
  }
}

async function getOrInitSession(sessionId) {
  if (activeSessions.has(sessionId)) {
    return activeSessions.get(sessionId);
  }

  const sessionData = {
    sessionId,
    sock: null,
    status: 'initializing', // initializing | scan_qr | connecting | connected | disconnected
    qrDataUrl: null,
    qrRaw: null,
    phoneNumber: null,
    name: null,
    reconnectTimer: null,
  };

  activeSessions.set(sessionId, sessionData);
  await startSocket(sessionId);
  return sessionData;
}

async function startSocket(sessionId) {
  const session = activeSessions.get(sessionId) || {
    sessionId,
    sock: null,
    status: 'initializing',
    qrDataUrl: null,
    qrRaw: null,
    phoneNumber: null,
    name: null,
  };
  activeSessions.set(sessionId, session);

  const authPath = path.join(SESSIONS_DIR, sessionId);
  const { state, saveCreds } = await useMultiFileAuthState(authPath);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: pino({ level: 'error' }),
    printQRInTerminal: false,
    auth: state,
    browser: ['SoftCents AI', 'Chrome', '1.0.0'],
    syncFullHistory: false,
    connectTimeoutMs: 60000,
    defaultQueryTimeoutMs: 60000,
    keepAliveIntervalMs: 25000,
  });

  session.sock = sock;

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      session.status = 'scan_qr';
      session.qrRaw = qr;
      try {
        session.qrDataUrl = await QRCode.toDataURL(qr, { scale: 6 });
      } catch (e) {
        console.error('QR code generation failed:', e.message);
      }
      sendLaravelWebhook({
        event: 'qr',
        sessionId,
        qr: session.qrDataUrl,
      });
    }

    if (connection === 'connecting') {
      session.status = 'connecting';
    }

    if (connection === 'open') {
      session.status = 'connected';
      session.qrDataUrl = null;
      session.qrRaw = null;
      const jid = sock.user?.id || '';
      session.phoneNumber = jid.split(':')[0].replace(/[^0-9]/g, '');
      session.name = sock.user?.name || null;

      console.log(`[WhatsApp QR] Session ${sessionId} connected successfully: ${session.phoneNumber}`);

      sendLaravelWebhook({
        event: 'connected',
        sessionId,
        phoneNumber: session.phoneNumber,
        name: session.name,
      });
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

      console.log(`[WhatsApp QR] Session ${sessionId} closed. Reason statusCode: ${statusCode}, shouldReconnect: ${shouldReconnect}`);

      if (statusCode === DisconnectReason.loggedOut) {
        session.status = 'disconnected';
        session.phoneNumber = null;
        session.qrDataUrl = null;
        session.qrRaw = null;
        session.sock = null;

        // Clean up auth dir
        try {
          fs.rmSync(authPath, { recursive: true, force: true });
        } catch (rmErr) {
          console.error(`Failed to remove auth dir for ${sessionId}:`, rmErr.message);
        }

        sendLaravelWebhook({
          event: 'disconnected',
          sessionId,
        });
      } else {
        session.status = 'reconnecting';
        if (session.reconnectTimer) clearTimeout(session.reconnectTimer);
        session.reconnectTimer = setTimeout(() => {
          startSocket(sessionId);
        }, 5000);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      try {
        if (!msg.message) continue;
        if (msg.key.fromMe) continue; // Skip messages sent by ourselves

        const remoteJid = msg.key.remoteJid || '';
        if (remoteJid === 'status@broadcast') continue;
        if (remoteJid.endsWith('@g.us')) continue; // Skip group messages for 1-to-1 customer support

        const senderPhone = remoteJid.replace(/@.*/, '').replace(/[^0-9]/g, '');
        const pushName = msg.pushName || '';

        // Extract message content
        const text =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          msg.message.videoMessage?.caption ||
          msg.message.documentMessage?.caption ||
          (msg.message.audioMessage ? 'Voice message' : '') ||
          '';

        let msgType = 'text';
        if (msg.message.imageMessage) msgType = 'image';
        else if (msg.message.audioMessage) msgType = 'audio';
        else if (msg.message.videoMessage) msgType = 'video';
        else if (msg.message.documentMessage) msgType = 'document';

        console.log(`[WhatsApp QR] Inbound msg from ${senderPhone} (${pushName}): ${text}`);

        sendLaravelWebhook({
          event: 'message',
          sessionId,
          messageId: msg.key.id,
          from: senderPhone,
          remoteJid: remoteJid,
          name: pushName,
          text: text,
          type: msgType,
          timestamp: msg.messageTimestamp,
          raw: msg,
        });
      } catch (msgErr) {
        console.error('[WhatsApp QR] Error processing incoming message:', msgErr.message);
      }
    }
  });

  return session;
}

// ── Endpoints ──────────────────────────────────────────────────

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    activeSessions: Array.from(activeSessions.keys()),
  });
});

// Start or retrieve session
app.post('/session/:sessionId/start', async (req, res) => {
  const { sessionId } = req.params;
  try {
    const session = await getOrInitSession(sessionId);
    res.json({
      success: true,
      sessionId,
      status: session.status,
      phoneNumber: session.phoneNumber,
      qr: session.qrDataUrl,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get session status & QR
app.get('/session/:sessionId/status', async (req, res) => {
  const { sessionId } = req.params;
  const session = activeSessions.get(sessionId);

  if (!session) {
    // Check if auth folder exists on disk (persistent session)
    const authPath = path.join(SESSIONS_DIR, sessionId);
    if (fs.existsSync(authPath)) {
      const restored = await getOrInitSession(sessionId);
      return res.json({
        sessionId,
        status: restored.status,
        phoneNumber: restored.phoneNumber,
        qr: restored.qrDataUrl,
        name: restored.name,
      });
    }

    return res.json({
      sessionId,
      status: 'disconnected',
      phoneNumber: null,
      qr: null,
      name: null,
    });
  }

  res.json({
    sessionId,
    status: session.status,
    phoneNumber: session.phoneNumber,
    qr: session.qrDataUrl,
    name: session.name,
  });
});

// Send message
app.post('/session/:sessionId/send', async (req, res) => {
  const { sessionId } = req.params;
  const { to, remoteJid, text } = req.body;

  if ((!to && !remoteJid) || !text) {
    return res.status(400).json({ success: false, error: 'Parameters "to" (or "remoteJid") and "text" are required.' });
  }

  const session = activeSessions.get(sessionId);
  if (!session || !session.sock || session.status !== 'connected') {
    return res.status(503).json({ success: false, error: 'Session is not connected to WhatsApp.' });
  }

  try {
    let targetJid = remoteJid;
    if (!targetJid) {
      if (to && to.includes('@')) {
        targetJid = to;
      } else {
        const cleanNumber = (to || '').replace(/[^0-9]/g, '');
        targetJid = `${cleanNumber}@s.whatsapp.net`;
      }
    }

    console.log(`[WhatsApp QR] Sending message to ${targetJid} via session ${sessionId}: ${text}`);
    const result = await session.sock.sendMessage(targetJid, { text: String(text) });

    res.json({
      success: true,
      targetJid,
      messageId: result?.key?.id,
      timestamp: result?.messageTimestamp,
    });
  } catch (sendErr) {
    console.error(`[WhatsApp QR] Send failed to ${remoteJid || to}: ${sendErr.message}`);
    res.status(500).json({ success: false, error: sendErr.message });
  }
});

// Logout / disconnect session
app.post('/session/:sessionId/logout', async (req, res) => {
  const { sessionId } = req.params;
  const session = activeSessions.get(sessionId);

  try {
    if (session && session.sock) {
      await session.sock.logout().catch(() => {});
    }

    const authPath = path.join(SESSIONS_DIR, sessionId);
    if (fs.existsSync(authPath)) {
      fs.rmSync(authPath, { recursive: true, force: true });
    }

    activeSessions.delete(sessionId);

    sendLaravelWebhook({
      event: 'disconnected',
      sessionId,
    });

    res.json({ success: true, message: 'Session logged out and cleared.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Auto-restore any existing sessions on startup
async function autoRestoreSessions() {
  try {
    if (fs.existsSync(SESSIONS_DIR)) {
      const dirs = fs.readdirSync(SESSIONS_DIR);
      for (const dir of dirs) {
        const fullPath = path.join(SESSIONS_DIR, dir);
        if (fs.statSync(fullPath).isDirectory()) {
          console.log(`[WhatsApp QR] Auto-restoring saved session: ${dir}`);
          await getOrInitSession(dir);
        }
      }
    }
  } catch (restoreErr) {
    console.error('[WhatsApp QR] Failed during auto-restore:', restoreErr.message);
  }
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`WhatsApp QR Node.js service running on port ${PORT}`);
  autoRestoreSessions();
});
