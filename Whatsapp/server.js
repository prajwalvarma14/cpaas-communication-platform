require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const {
  PORT = 3000,
  PHONE_NUMBER_ID,
  ACCESS_TOKEN,
  VERIFY_TOKEN,
  FORWARD_WEBHOOK_URL
} = process.env;

// ANSI Colors for Console
const COLORS = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  blue: "\x1b[34m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  red: "\x1b[31m",
  dim: "\x1b[2m"
};

// State: Store last 500 messages
const messagesLog = [];
const MAX_MESSAGES = 500;

// Helper: Add message to log
function logIncomingMessage(msgData) {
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
//  🟢 DASHBOARD REDIRECT
// ═══════════════════════════════════════════════════
app.get('/', (req, res) => {
  res.json({
    name: "WhatsApp Cloud API Server",
    status: "running",
    endpoints: {
      "GET /webhook": "Webhook verification",
      "POST /webhook": "Receive incoming messages",
      "POST /api/send": "Send text message",
      "POST /api/send-media": "Send media message",
      "GET /api/messages": "View message log",
      "GET /health": "Health check"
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
      hasPhoneNumberId: !!PHONE_NUMBER_ID,
      hasAccessToken: !!ACCESS_TOKEN,
      hasVerifyToken: !!VERIFY_TOKEN
    }
  });
});

// ═══════════════════════════════════════════════════
//  📜 MESSAGE LOG API
// ═══════════════════════════════════════════════════
app.get('/api/messages', (req, res) => {
  res.json({
    count: messagesLog.length,
    messages: messagesLog
  });
});

// ═══════════════════════════════════════════════════
//  🛡️ WEBHOOK VERIFICATION
// ═══════════════════════════════════════════════════
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token) {
    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log(`${COLORS.green}✅ Webhook verified successfully!${COLORS.reset}`);
      return res.status(200).send(challenge);
    } else {
      console.log(`${COLORS.red}❌ Webhook verification failed. Token mismatch.${COLORS.reset}`);
      return res.sendStatus(403);
    }
  }
  return res.sendStatus(400);
});

// ═══════════════════════════════════════════════════
//  📩 RECEIVE INCOMING MESSAGES
// ═══════════════════════════════════════════════════
app.post('/webhook', async (req, res) => {
  try {
    const body = req.body;

    if (body.object) {
      if (body.entry && body.entry[0].changes && body.entry[0].changes[0] && body.entry[0].changes[0].value.messages && body.entry[0].changes[0].value.messages[0]) {
        
        const changeValue = body.entry[0].changes[0].value;
        const message = changeValue.messages[0];
        const contact = changeValue.contacts ? changeValue.contacts[0] : {};
        
        const from = message.from;
        const name = contact.profile ? contact.profile.name : 'Unknown';
        const type = message.type;
        const timestamp = getFormattedTime();

        let content = '';
        
        switch(type) {
          case 'text':
            content = message.text.body;
            break;
          case 'image':
            content = `[Image ID: ${message.image.id}]`;
            break;
          case 'document':
            content = `[Document ID: ${message.document.id}]`;
            break;
          case 'audio':
            content = `[Audio ID: ${message.audio.id}]`;
            break;
          case 'video':
            content = `[Video ID: ${message.video.id}]`;
            break;
          case 'location':
            content = `[Location: Lat ${message.location.latitude}, Long ${message.location.longitude}]`;
            break;
          case 'contacts':
            content = `[Contacts Shared]`;
            break;
          case 'interactive':
            if (message.interactive.type === 'button_reply') {
              content = `[Button Reply: ${message.interactive.button_reply.title}]`;
            } else if (message.interactive.type === 'list_reply') {
              content = `[List Reply: ${message.interactive.list_reply.title}]`;
            }
            break;
          default:
            content = `[Unsupported Message Type: ${type}]`;
        }

        const msgObj = { id: message.id, from, name, type, content, timestamp };
        logIncomingMessage(msgObj);

        console.log(`\n${COLORS.cyan}📩 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${COLORS.reset}`);
        console.log(`   ${COLORS.dim}From:${COLORS.reset} +${from} (${name})`);
        console.log(`   ${COLORS.dim}Type:${COLORS.reset} ${type}`);
        console.log(`   ${COLORS.dim}Message:${COLORS.reset} ${content}`);
        console.log(`   ${COLORS.dim}Time:${COLORS.reset} ${timestamp}`);
        console.log(`${COLORS.cyan}📩 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${COLORS.reset}\n`);

        // Forward to external webhook if configured
        if (FORWARD_WEBHOOK_URL) {
          try {
            await fetch(FORWARD_WEBHOOK_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(msgObj)
            });
          } catch (err) {
            console.error(`${COLORS.red}⚠️ Failed to forward message to webhook: ${err.message}${COLORS.reset}`);
          }
        }

        // Auto-reply logic
        await handleAutoReply(from, content.toLowerCase());

      } else if (body.entry && body.entry[0].changes && body.entry[0].changes[0] && body.entry[0].changes[0].value.statuses) {
        // Handle message status updates (sent, delivered, read)
        const status = body.entry[0].changes[0].value.statuses[0];
        console.log(`${COLORS.yellow}📊 Status Update: Message ${status.id} was ${status.status} to +${status.recipient_id}${COLORS.reset}`);
      }
      
      res.sendStatus(200);
    } else {
      res.sendStatus(404);
    }
  } catch (error) {
    console.error(`${COLORS.red}❌ Error processing webhook: ${error.message}${COLORS.reset}`);
    res.sendStatus(500);
  }
});

// ═══════════════════════════════════════════════════
//  🤖 AUTO-REPLY LOGIC
// ═══════════════════════════════════════════════════
async function handleAutoReply(to, messageText) {
  try {
    let replyText = null;

    if (messageText.includes('hi') || messageText.includes('hello')) {
      replyText = "Hello! 👋 Welcome to our service. How can we help you today?";
    } else if (messageText.includes('help')) {
      replyText = "Here are some commands you can try:\n- 'hi' to say hello\n- 'help' for this menu\n- 'status' to check server status";
    } else if (messageText.includes('status')) {
      replyText = "Our server is running perfectly! 🚀";
    }

    if (replyText) {
      await sendWhatsAppMessage({ to, message: replyText });
      console.log(`${COLORS.green}🤖 Auto-replied to +${to}${COLORS.reset}`);
    }
  } catch (err) {
    console.error(`${COLORS.red}❌ Error in auto-reply: ${err.message}${COLORS.reset}`);
  }
}

// ═══════════════════════════════════════════════════
//  CORE SEND FUNCTION
// ═══════════════════════════════════════════════════
async function sendWhatsAppMessage(data) {
  if (!PHONE_NUMBER_ID || !ACCESS_TOKEN) {
    throw new Error('PHONE_NUMBER_ID or ACCESS_TOKEN is missing from .env');
  }

  const { to, message, type = 'text', template, media_url, caption } = data;
  
  const payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: to,
    type: type
  };

  if (type === 'text') {
    payload.text = { preview_url: false, body: message };
  } else if (type === 'template') {
    payload.template = template;
  } else if (['image', 'document', 'audio', 'video'].includes(type)) {
    payload[type] = { link: media_url };
    if (caption && type !== 'audio') {
      payload[type].caption = caption;
    }
  }

  const response = await fetch(`https://graph.facebook.com/v17.0/${PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const responseData = await response.json();
  
  if (!response.ok) {
    throw new Error(JSON.stringify(responseData));
  }
  
  return responseData;
}

// ═══════════════════════════════════════════════════
//  🚀 SEND MESSAGES API
// ═══════════════════════════════════════════════════
app.post('/api/send', async (req, res) => {
  try {
    const { to, message, type, template } = req.body;
    
    if (!to) {
      return res.status(400).json({ error: "Missing 'to' parameter" });
    }

    if (!message && type !== 'template') {
      return res.status(400).json({ error: "Missing 'message' parameter" });
    }

    const result = await sendWhatsAppMessage({ to, message, type, template });
    res.json({ success: true, result });
    console.log(`${COLORS.green}📤 Sent message to +${to}${COLORS.reset}`);
  } catch (error) {
    console.error(`${COLORS.red}❌ Error sending message: ${error.message}${COLORS.reset}`);
    res.status(500).json({ error: error.message });
  }
});

// ═══════════════════════════════════════════════════
//  🖼️ SEND MEDIA API
// ═══════════════════════════════════════════════════
app.post('/api/send-media', async (req, res) => {
  try {
    const { to, type, media_url, caption } = req.body;
    
    if (!to || !type || !media_url) {
      return res.status(400).json({ error: "Missing required parameters (to, type, media_url)" });
    }

    if (!['image', 'document', 'audio', 'video'].includes(type)) {
      return res.status(400).json({ error: "Invalid type. Must be image, document, audio, or video" });
    }

    const result = await sendWhatsAppMessage({ to, type, media_url, caption });
    res.json({ success: true, result });
    console.log(`${COLORS.green}📤 Sent ${type} to +${to}${COLORS.reset}`);
  } catch (error) {
    console.error(`${COLORS.red}❌ Error sending media: ${error.message}${COLORS.reset}`);
    res.status(500).json({ error: error.message });
  }
});

// ═══════════════════════════════════════════════════
//  🏁 START SERVER
// ═══════════════════════════════════════════════════
app.listen(PORT, () => {
  console.log(`\n${COLORS.green}🟢 WhatsApp Server running on port ${PORT}${COLORS.reset}`);
  console.log(`📋 Endpoints:`);
  console.log(`   ${COLORS.blue}GET${COLORS.reset}  /webhook        → Webhook verification`);
  console.log(`   ${COLORS.yellow}POST${COLORS.reset} /webhook        → Receive messages`);
  console.log(`   ${COLORS.yellow}POST${COLORS.reset} /api/send       → Send text message`);
  console.log(`   ${COLORS.yellow}POST${COLORS.reset} /api/send-media → Send media message`);
  console.log(`   ${COLORS.blue}GET${COLORS.reset}  /api/messages   → View message log`);
  console.log(`   ${COLORS.blue}GET${COLORS.reset}  /health         → Health check`);
  console.log(`\n${COLORS.yellow}⚠️  Remember to:${COLORS.reset}`);
  console.log(`   1. Set up ngrok: ${COLORS.cyan}ngrok http ${PORT}${COLORS.reset}`);
  console.log(`   2. Configure webhook URL in Meta Dashboard`);
  console.log(`   3. Subscribe to 'messages' webhook field\n`);
});
