require('dotenv').config();
const express = require('express');
const cors = require('cors');
const plivo = require('plivo');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const PORT = process.env.PORT || 3002;
const AUTH_ID = process.env.PLIVO_AUTH_ID;
const AUTH_TOKEN = process.env.PLIVO_AUTH_TOKEN;
const PLIVO_PHONE_NUMBER = process.env.PLIVO_PHONE_NUMBER;
const FORWARD_WEBHOOK_URL = process.env.FORWARD_WEBHOOK_URL;

// ANSI Colors for Console
const COLORS = {
    reset: "\x1b[0m",
    green: "\x1b[32m",
    blue: "\x1b[34m",
    yellow: "\x1b[33m",
    cyan: "\x1b[36m",
    red: "\x1b[31m",
    magenta: "\x1b[35m",
    dim: "\x1b[2m"
};

// Initialize Plivo Client
let plivoClient = null;
if (AUTH_ID && AUTH_ID !== 'YOUR_AUTH_ID_HERE' && AUTH_TOKEN && AUTH_TOKEN !== 'YOUR_AUTH_TOKEN_HERE') {
    plivoClient = new plivo.Client(AUTH_ID, AUTH_TOKEN);
    console.log(`${COLORS.green}✅ Plivo SMS client initialized successfully${COLORS.reset}`);
} else {
    console.log(`${COLORS.yellow}⚠️  Plivo credentials not configured. Set them in .env file.${COLORS.reset}`);
}

// In-memory message store
const MAX_MESSAGES = 500;
const messagesLog = [];
const deliveryLog = [];

// Helper: Add message to log
function logMessage(msgData) {
    messagesLog.unshift(msgData);
    if (messagesLog.length > MAX_MESSAGES) {
        messagesLog.pop();
    }
}

// Helper: Format date
function getFormattedTime() {
    const now = new Date();
    return now.toISOString().replace('T', ' ').substring(0, 19);
}

// ═══════════════════════════════════════════════════
//  📖 ROOT — API DOCUMENTATION
// ═══════════════════════════════════════════════════
app.get('/', (req, res) => {
    res.json({
        name: 'Plivo SMS Server',
        status: 'running',
        api_provider: 'Plivo (https://www.plivo.com)',
        endpoints: {
            'POST /api/send':        'Send a single SMS',
            'POST /api/send-bulk':   'Send SMS to multiple recipients',
            'POST /webhook/inbound': 'Receive incoming SMS (Plivo webhook)',
            'POST /webhook/status':  'Delivery status updates (Plivo webhook)',
            'GET  /api/messages':    'View message log',
            'GET  /api/delivery':    'View delivery reports',
            'GET  /health':          'Health check'
        }
    });
});

// ═══════════════════════════════════════════════════
//  ✅ HEALTH CHECK
// ═══════════════════════════════════════════════════
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        config: {
            hasPlivoAuthId: !!AUTH_ID && AUTH_ID !== 'YOUR_AUTH_ID_HERE',
            hasPlivoAuthToken: !!AUTH_TOKEN && AUTH_TOKEN !== 'YOUR_AUTH_TOKEN_HERE',
            hasPlivoPhoneNumber: !!PLIVO_PHONE_NUMBER && PLIVO_PHONE_NUMBER !== '+1XXXXXXXXXX',
            clientInitialized: !!plivoClient
        }
    });
});

// ═══════════════════════════════════════════════════
//  🚀 SEND SINGLE SMS
// ═══════════════════════════════════════════════════
app.post('/api/send', async (req, res) => {
    if (!plivoClient) {
        return res.status(500).json({
            error: 'Plivo Client not initialized. Check PLIVO_AUTH_ID and PLIVO_AUTH_TOKEN in .env'
        });
    }

    try {
        const { to, message, from } = req.body;

        if (!to) {
            return res.status(400).json({ error: "Missing 'to' phone number (with country code, e.g. +919876543210)" });
        }
        if (!message) {
            return res.status(400).json({ error: "Missing 'message' text" });
        }

        const src = from || PLIVO_PHONE_NUMBER;

        if (!src || src === '+1XXXXXXXXXX') {
            return res.status(400).json({ error: "No sender number configured. Set PLIVO_PHONE_NUMBER in .env or pass 'from' in request." });
        }

        console.log(`${COLORS.cyan}📤 Sending SMS to: ${to}${COLORS.reset}`);

        const response = await plivoClient.messages.create({
            src: src,
            dst: to.replace('+', ''),
            text: message,
            url: process.env.PUBLIC_URL ? `${process.env.PUBLIC_URL}/webhook/status` : undefined,
            method: 'POST'
        });

        const msgObj = {
            direction: 'outbound',
            messageUuid: response.messageUuid,
            from: src,
            to: to,
            message: message,
            status: 'queued',
            timestamp: getFormattedTime()
        };

        logMessage(msgObj);

        console.log(`${COLORS.green}✅ SMS sent! UUID: ${response.messageUuid}${COLORS.reset}`);
        res.json({ success: true, messageUuid: response.messageUuid, result: response });

    } catch (error) {
        console.error(`${COLORS.red}❌ Error sending SMS: ${error.message}${COLORS.reset}`);
        res.status(500).json({ error: error.message });
    }
});

// ═══════════════════════════════════════════════════
//  📨 SEND BULK SMS
// ═══════════════════════════════════════════════════
app.post('/api/send-bulk', async (req, res) => {
    if (!plivoClient) {
        return res.status(500).json({ error: 'Plivo Client not initialized.' });
    }

    try {
        const { recipients, message, from } = req.body;

        if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
            return res.status(400).json({ error: "Missing 'recipients' array of phone numbers" });
        }
        if (!message) {
            return res.status(400).json({ error: "Missing 'message' text" });
        }

        const src = from || PLIVO_PHONE_NUMBER;
        // Plivo supports bulk by joining numbers with '<'
        const dst = recipients.map(r => r.replace('+', '')).join('<');

        console.log(`${COLORS.cyan}📨 Sending bulk SMS to ${recipients.length} recipients${COLORS.reset}`);

        const response = await plivoClient.messages.create({
            src: src,
            dst: dst,
            text: message,
            url: process.env.PUBLIC_URL ? `${process.env.PUBLIC_URL}/webhook/status` : undefined,
            method: 'POST'
        });

        recipients.forEach((r, i) => {
            logMessage({
                direction: 'outbound-bulk',
                messageUuid: response.messageUuid?.[i] || response.messageUuid,
                from: src,
                to: r,
                message: message,
                status: 'queued',
                timestamp: getFormattedTime()
            });
        });

        console.log(`${COLORS.green}✅ Bulk SMS queued!${COLORS.reset}`);
        res.json({ success: true, recipientCount: recipients.length, result: response });

    } catch (error) {
        console.error(`${COLORS.red}❌ Error sending bulk SMS: ${error.message}${COLORS.reset}`);
        res.status(500).json({ error: error.message });
    }
});

// ═══════════════════════════════════════════════════
//  📩 RECEIVE INCOMING SMS (Plivo Webhook)
// ═══════════════════════════════════════════════════
app.post('/webhook/inbound', async (req, res) => {
    try {
        const from = req.body.From || 'Unknown';
        const to = req.body.To || 'Unknown';
        const text = req.body.Text || '';
        const messageUuid = req.body.MessageUUID || 'Unknown';
        const timestamp = getFormattedTime();

        console.log(`\n${COLORS.magenta}📩 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${COLORS.reset}`);
        console.log(`   ${COLORS.dim}From:${COLORS.reset}    +${from}`);
        console.log(`   ${COLORS.dim}To:${COLORS.reset}      +${to}`);
        console.log(`   ${COLORS.dim}Message:${COLORS.reset} ${text}`);
        console.log(`   ${COLORS.dim}UUID:${COLORS.reset}    ${messageUuid}`);
        console.log(`   ${COLORS.dim}Time:${COLORS.reset}    ${timestamp}`);
        console.log(`${COLORS.magenta}📩 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${COLORS.reset}\n`);

        const msgObj = {
            direction: 'inbound',
            messageUuid: messageUuid,
            from: from,
            to: to,
            message: text,
            status: 'received',
            timestamp: timestamp
        };

        logMessage(msgObj);

        // Forward to external webhook if configured
        if (FORWARD_WEBHOOK_URL) {
            try {
                await fetch(FORWARD_WEBHOOK_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(msgObj)
                });
                console.log(`${COLORS.blue}↗️  Forwarded to webhook${COLORS.reset}`);
            } catch (err) {
                console.error(`${COLORS.red}⚠️ Failed to forward: ${err.message}${COLORS.reset}`);
            }
        }

        // Auto-reply logic
        await handleAutoReply(from, text.toLowerCase());

        res.sendStatus(200);

    } catch (error) {
        console.error(`${COLORS.red}❌ Error processing inbound SMS: ${error.message}${COLORS.reset}`);
        res.sendStatus(500);
    }
});

// ═══════════════════════════════════════════════════
//  🤖 AUTO-REPLY LOGIC
// ═══════════════════════════════════════════════════
async function handleAutoReply(to, messageText) {
    if (!plivoClient) return;

    try {
        let replyText = null;

        if (messageText.includes('hi') || messageText.includes('hello')) {
            replyText = "Hello! 👋 Thanks for reaching out. Reply HELP for assistance or STOP to unsubscribe.";
        } else if (messageText.includes('help')) {
            replyText = "Available commands:\n- HELLO: Greeting\n- HELP: This menu\n- STATUS: Server status\n- STOP: Unsubscribe";
        } else if (messageText.includes('status')) {
            replyText = "✅ All systems operational!";
        } else if (messageText.includes('stop')) {
            replyText = "You have been unsubscribed. Reply START to re-subscribe.";
        }

        if (replyText && PLIVO_PHONE_NUMBER && PLIVO_PHONE_NUMBER !== '+1XXXXXXXXXX') {
            await plivoClient.messages.create({
                src: PLIVO_PHONE_NUMBER,
                dst: to.replace('+', ''),
                text: replyText
            });
            console.log(`${COLORS.green}🤖 Auto-replied to +${to}${COLORS.reset}`);
        }
    } catch (err) {
        console.error(`${COLORS.red}❌ Error in auto-reply: ${err.message}${COLORS.reset}`);
    }
}

// ═══════════════════════════════════════════════════
//  📊 DELIVERY STATUS WEBHOOK
// ═══════════════════════════════════════════════════
app.post('/webhook/status', (req, res) => {
    const messageUuid = req.body.MessageUUID;
    const status = req.body.Status;
    const to = req.body.To;
    const from = req.body.From;
    const errorCode = req.body.ErrorCode;
    const timestamp = getFormattedTime();

    const statusEmoji = {
        queued: '📋',
        sent: '📤',
        delivered: '✅',
        undelivered: '❌',
        failed: '💥',
        rejected: '🚫'
    };

    const emoji = statusEmoji[status] || '📊';

    console.log(`${COLORS.yellow}${emoji} Delivery Status: ${messageUuid} → ${status} (To: +${to})${COLORS.reset}`);
    if (errorCode) {
        console.log(`   ${COLORS.red}Error Code: ${errorCode}${COLORS.reset}`);
    }

    // Update the message in log if found
    const msgIndex = messagesLog.findIndex(m => m.messageUuid === messageUuid);
    if (msgIndex !== -1) {
        messagesLog[msgIndex].status = status;
    }

    // Store in delivery log
    deliveryLog.unshift({
        messageUuid,
        from,
        to,
        status,
        errorCode: errorCode || null,
        timestamp
    });

    if (deliveryLog.length > MAX_MESSAGES) {
        deliveryLog.pop();
    }

    res.sendStatus(200);
});

// ═══════════════════════════════════════════════════
//  📜 MESSAGE LOG API
// ═══════════════════════════════════════════════════
app.get('/api/messages', (req, res) => {
    const direction = req.query.direction; // 'inbound' or 'outbound'
    let filtered = messagesLog;

    if (direction) {
        filtered = messagesLog.filter(m => m.direction.startsWith(direction));
    }

    res.json({
        count: filtered.length,
        messages: filtered
    });
});

// ═══════════════════════════════════════════════════
//  📊 DELIVERY REPORTS API
// ═══════════════════════════════════════════════════
app.get('/api/delivery', (req, res) => {
    res.json({
        count: deliveryLog.length,
        reports: deliveryLog
    });
});

// ═══════════════════════════════════════════════════
//  🏁 START SERVER
// ═══════════════════════════════════════════════════
app.listen(PORT, () => {
    console.log(`
${COLORS.green}🟢 Plivo SMS Server running on port ${PORT}${COLORS.reset}
${COLORS.blue}📋 Endpoints:${COLORS.reset}
   ${COLORS.yellow}POST${COLORS.reset} /api/send          → Send single SMS
   ${COLORS.yellow}POST${COLORS.reset} /api/send-bulk     → Send bulk SMS
   ${COLORS.yellow}POST${COLORS.reset} /webhook/inbound   → Receive incoming SMS (Plivo webhook)
   ${COLORS.yellow}POST${COLORS.reset} /webhook/status    → Delivery status updates
   ${COLORS.blue}GET${COLORS.reset}  /api/messages      → View message log
   ${COLORS.blue}GET${COLORS.reset}  /api/delivery      → View delivery reports
   ${COLORS.blue}GET${COLORS.reset}  /health            → Health check

${COLORS.yellow}⚠️  To receive incoming SMS:${COLORS.reset}
   1. Start ngrok: ${COLORS.cyan}ngrok http ${PORT}${COLORS.reset}
   2. Copy the https URL
   3. In Plivo Dashboard → Phone Numbers → Your Number
      Set ${COLORS.cyan}Message URL${COLORS.reset} to: https://YOUR_NGROK_URL/webhook/inbound
   4. For delivery reports, set ${COLORS.cyan}Status URL${COLORS.reset} in the send request
      or configure at: https://YOUR_NGROK_URL/webhook/status
`);
});
