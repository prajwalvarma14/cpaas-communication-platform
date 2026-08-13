// ═══════════════════════════════════════════════════════════════════
//  CPaaS API Showdown — Interactive Dashboard Logic
// ═══════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  initNavTabs();
  initCodeNav();
  initTestPanel();
  initResponseTabs();
  initScrollAnimations();
  animateScoreMeters();
});

// ── NAV TABS ───────────────────────────────────────────────────────
function initNavTabs() {
  const buttons = document.querySelectorAll('.nav-tabs__btn');
  const nav = document.getElementById('navTabs');

  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const sectionId = btn.dataset.section;
      const section = document.getElementById(sectionId);
      if (section) {
        const offset = nav.offsetHeight + 20;
        const top = section.getBoundingClientRect().top + window.pageYOffset - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });

  // Sticky highlight on scroll
  const sections = ['overview', 'comparison', 'providers', 'code', 'test', 'verdict'];
  window.addEventListener('scroll', () => {
    const scrollPos = window.scrollY + nav.offsetHeight + 60;
    let current = 'overview';

    sections.forEach(id => {
      const el = document.getElementById(id);
      if (el && el.offsetTop <= scrollPos) {
        current = id;
      }
    });

    buttons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.section === current);
    });
  });
}

// ── CODE SNIPPET NAVIGATION ────────────────────────────────────────
function initCodeNav() {
  const buttons = document.querySelectorAll('.code-nav__btn');
  const panels = document.querySelectorAll('.code-panel');

  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const target = btn.dataset.code;
      panels.forEach(panel => {
        panel.classList.toggle('active', panel.id === `code-${target}`);
      });
    });
  });
}

// ── COPY CODE ──────────────────────────────────────────────────────
function copyCode(button) {
  const codeBlock = button.closest('.code-block');
  const code = codeBlock.querySelector('code').innerText;

  navigator.clipboard.writeText(code).then(() => {
    const originalText = button.textContent;
    button.textContent = '✅ Copied!';
    button.classList.add('copied');
    setTimeout(() => {
      button.textContent = originalText;
      button.classList.remove('copied');
    }, 2000);
  }).catch(() => {
    // Fallback
    const textarea = document.createElement('textarea');
    textarea.value = code;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    button.textContent = '✅ Copied!';
    setTimeout(() => { button.textContent = '📋 Copy'; }, 2000);
  });
}

// ── TEST PANEL ─────────────────────────────────────────────────────
function initTestPanel() {
  const actionSelect = document.getElementById('testAction');
  const providerSelect = document.getElementById('testProvider');

  function updateFields() {
    const action = actionSelect.value;
    document.getElementById('smsFields').style.display = action === 'send_sms' ? 'block' : 'none';
    document.getElementById('waFields').style.display = action === 'receive_whatsapp' ? 'block' : 'none';
    document.getElementById('callFields').style.display = action === 'incoming_call' ? 'block' : 'none';
  }

  function updateActions() {
    const provider = providerSelect.value;
    const actionOptions = actionSelect.querySelectorAll('option');

    // Reset all options
    actionOptions.forEach(opt => {
      opt.disabled = false;
      opt.style.opacity = '1';
    });

    // Disable unsupported actions per provider
    const smsOpt = actionSelect.querySelector('option[value="send_sms"]');
    const waOpt = actionSelect.querySelector('option[value="receive_whatsapp"]');
    const callOpt = actionSelect.querySelector('option[value="incoming_call"]');

    if (provider === 'meta') {
      smsOpt.disabled = true;
      smsOpt.style.opacity = '0.4';
      callOpt.disabled = true;
      callOpt.style.opacity = '0.4';
      actionSelect.value = 'receive_whatsapp';
    } else if (provider === 'plivo') {
      waOpt.disabled = true;
      waOpt.style.opacity = '0.4';
      if (actionSelect.value === 'receive_whatsapp') {
        actionSelect.value = 'send_sms';
      }
    }

    updateFields();
  }

  actionSelect.addEventListener('change', updateFields);
  providerSelect.addEventListener('change', updateActions);
  updateActions();
}

// ── RESPONSE TABS ──────────────────────────────────────────────────
function initResponseTabs() {
  const tabs = document.querySelectorAll('.response-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const target = tab.dataset.tab;
      document.getElementById('requestBox').style.display = target === 'request' ? 'block' : 'none';
      document.getElementById('responseBox').style.display = target === 'response' ? 'block' : 'none';
      document.getElementById('webhookBox').style.display = target === 'webhook' ? 'block' : 'none';
    });
  });
}

// ── RUN TEST SIMULATION ────────────────────────────────────────────
function runTest() {
  const provider = document.getElementById('testProvider').value;
  const action = document.getElementById('testAction').value;
  const btn = document.getElementById('runTestBtn');

  // Button animation
  btn.textContent = '⏳ Simulating...';
  btn.disabled = true;

  setTimeout(() => {
    let request, response, webhook;

    if (action === 'send_sms') {
      const phone = document.getElementById('testPhone').value;
      const message = document.getElementById('testMessage').value;
      ({ request, response, webhook } = simulateSMS(provider, phone, message));
    } else if (action === 'receive_whatsapp') {
      const from = document.getElementById('testWAFrom').value;
      const msg = document.getElementById('testWAMessage').value;
      ({ request, response, webhook } = simulateWhatsApp(provider, from, msg));
    } else if (action === 'incoming_call') {
      const caller = document.getElementById('testCallerNum').value;
      const dtmf = document.getElementById('testDTMF').value;
      ({ request, response, webhook } = simulateCall(provider, caller, dtmf));
    }

    // Typewriter effect
    typewriterOutput('requestOutput', request);
    typewriterOutput('responseOutput', response);
    typewriterOutput('webhookOutput', webhook);

    btn.textContent = '✅ Done!';
    setTimeout(() => {
      btn.textContent = '🚀 Run Simulation';
      btn.disabled = false;
    }, 1500);
  }, 800);
}

// ── SIMULATION GENERATORS ──────────────────────────────────────────

function simulateSMS(provider, phone, message) {
  const timestamp = new Date().toISOString();
  const msgId = 'msg_' + Math.random().toString(36).substr(2, 12);

  const configs = {
    vonage: {
      request: `POST https://rest.nexmo.com/sms/json
Content-Type: application/json
Authorization: Basic <base64(API_KEY:API_SECRET)>

{
  "from": "YourBrand",
  "to": "${phone.replace('+', '')}",
  "text": "${message}"
}`,
      response: `HTTP/1.1 200 OK

{
  "message-count": "1",
  "messages": [
    {
      "to": "${phone.replace('+', '')}",
      "message-id": "${msgId}",
      "status": "0",
      "remaining-balance": "8.42",
      "message-price": "0.00800000",
      "network": "40411"
    }
  ]
}`,
      webhook: `// Delivery Receipt → YOUR webhook
POST https://YOUR-WEBHOOK-URL.com/delivery

{
  "msisdn": "${phone.replace('+', '')}",
  "to": "YourBrand",
  "network-code": "40411",
  "messageId": "${msgId}",
  "price": "0.00800000",
  "status": "delivered",
  "scts": "${timestamp}",
  "err-code": "0",
  "api-key": "YOUR_API_KEY"
}`
    },
    plivo: {
      request: `POST https://api.plivo.com/v1/Account/AUTH_ID/Message/
Content-Type: application/json
Authorization: Basic <base64(AUTH_ID:AUTH_TOKEN)>

{
  "src": "+1XXXXXXXXXX",
  "dst": "${phone}",
  "text": "${message}"
}`,
      response: `HTTP/1.1 202 Accepted

{
  "message": "message(s) queued",
  "message_uuid": ["${msgId}"],
  "api_id": "api_${Math.random().toString(36).substr(2, 8)}"
}`,
      webhook: `// Delivery Report → YOUR webhook
POST https://YOUR-WEBHOOK-URL.com/delivery

{
  "Status": "delivered",
  "From": "+1XXXXXXXXXX",
  "To": "${phone}",
  "MessageUUID": "${msgId}",
  "TotalAmount": "0.00500",
  "Units": "1"
}`
    },
    msg91: {
      request: `POST https://control.msg91.com/api/v5/flow/
Content-Type: application/json
authkey: YOUR_AUTH_KEY

{
  "template_id": "YOUR_TEMPLATE_ID",
  "short_url": "0",
  "recipients": [
    {
      "mobiles": "${phone.replace('+', '')}",
      "var1": "${message}"
    }
  ]
}`,
      response: `HTTP/1.1 200 OK

{
  "type": "success",
  "message": "Request accepted",
  "request_id": "req_${Math.random().toString(36).substr(2, 12)}"
}`,
      webhook: `// MSG91 does not send delivery webhooks by default.
// Check delivery status via:
GET https://control.msg91.com/api/v5/report?request_id=req_xxx

{
  "type": "success",
  "data": [
    {
      "requestId": "req_xxx",
      "mobile": "${phone.replace('+', '')}",
      "status": "delivered",
      "deliveredAt": "${timestamp}"
    }
  ]
}`
    },
    exotel: {
      request: `POST https://ACCOUNT_SID:API_TOKEN@api.exotel.com/v1/Accounts/ACCOUNT_SID/Sms/send
Content-Type: application/x-www-form-urlencoded

From=0XXXXX40404&To=${phone}&Body=${encodeURIComponent(message)}`,
      response: `HTTP/1.1 200 OK
Content-Type: application/xml

<?xml version="1.0" encoding="UTF-8"?>
<TwilioResponse>
  <SMSMessage>
    <Sid>${msgId}</Sid>
    <DateCreated>${timestamp}</DateCreated>
    <DateUpdated>${timestamp}</DateUpdated>
    <AccountSid>YOUR_ACCOUNT_SID</AccountSid>
    <From>0XXXXX40404</From>
    <To>${phone}</To>
    <Body>${message}</Body>
    <Status>queued</Status>
    <Direction>outbound-api</Direction>
    <Price>0.15</Price>
  </SMSMessage>
</TwilioResponse>`,
      webhook: `// Status Callback → YOUR webhook
POST https://YOUR-WEBHOOK-URL.com/sms-status

{
  "SmsSid": "${msgId}",
  "SmsStatus": "sent",
  "To": "${phone}",
  "From": "0XXXXX40404",
  "DateSent": "${timestamp}"
}`
    },
    meta: {
      request: `// ❌ Meta WhatsApp Cloud API does NOT support SMS.
// Use a different provider for SMS.`,
      response: `// N/A — Meta is WhatsApp-only.`,
      webhook: `// N/A`
    }
  };

  return configs[provider] || configs.vonage;
}

function simulateWhatsApp(provider, from, message) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const msgId = 'wamid.' + Math.random().toString(36).substr(2, 20);

  const configs = {
    meta: {
      request: `// No outbound request needed — Meta sends TO your webhook.
// This is what Meta POSTs to your configured webhook URL:

POST https://YOUR-DOMAIN.com/webhook
Content-Type: application/json
X-Hub-Signature-256: sha256=<signature>`,
      response: `// Your server should respond with:
HTTP/1.1 200 OK

// Then internally process the message...`,
      webhook: `// ✅ Payload received at YOUR webhook:
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "BIZ_ACCOUNT_ID",
      "changes": [
        {
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "+1555XXXXXXX",
              "phone_number_id": "PHONE_NUMBER_ID"
            },
            "contacts": [
              {
                "profile": { "name": "User" },
                "wa_id": "${from.replace('+', '')}"
              }
            ],
            "messages": [
              {
                "from": "${from.replace('+', '')}",
                "id": "${msgId}",
                "timestamp": "${timestamp}",
                "text": { "body": "${message}" },
                "type": "text"
              }
            ]
          },
          "field": "messages"
        }
      ]
    }
  ]
}`
    },
    vonage: {
      request: `// Vonage POSTs inbound WhatsApp messages to your webhook:

POST https://YOUR-DOMAIN.com/webhooks/inbound
Content-Type: application/json`,
      response: `HTTP/1.1 200 OK`,
      webhook: `// ✅ Payload received at YOUR webhook:
{
  "message_uuid": "${msgId}",
  "from": {
    "type": "whatsapp",
    "number": "${from.replace('+', '')}"
  },
  "to": {
    "type": "whatsapp",
    "number": "YOUR_VONAGE_WHATSAPP_NUMBER"
  },
  "message": {
    "content": {
      "type": "text",
      "text": "${message}"
    }
  },
  "timestamp": "${new Date().toISOString()}",
  "channel": "whatsapp",
  "direction": "inbound"
}`
    },
    msg91: {
      request: `// MSG91 forwards WhatsApp messages to your configured webhook:

POST https://YOUR-DOMAIN.com/msg91/whatsapp-webhook
Content-Type: application/json`,
      response: `HTTP/1.1 200 OK`,
      webhook: `// ✅ Payload received at YOUR webhook:
{
  "sender": "${from}",
  "receiver": "YOUR_WHATSAPP_NUMBER",
  "message_type": "text",
  "message": "${message}",
  "timestamp": "${new Date().toISOString()}",
  "integrated_number": "YOUR_INTEGRATED_NUMBER"
}`
    },
    exotel: {
      request: `// Exotel forwards WhatsApp messages to your webhook:

POST https://YOUR-DOMAIN.com/exotel/whatsapp
Content-Type: application/json`,
      response: `HTTP/1.1 200 OK`,
      webhook: `// ✅ Payload received at YOUR webhook:
{
  "from": "${from}",
  "to": "YOUR_EXOTEL_WA_NUMBER",
  "body": "${message}",
  "type": "text",
  "timestamp": "${new Date().toISOString()}",
  "message_id": "${msgId}"
}`
    },
    plivo: {
      request: `// ❌ Plivo does NOT support WhatsApp.
// Use Meta Cloud API or Vonage for WhatsApp.`,
      response: `// N/A — Plivo does not have WhatsApp integration.`,
      webhook: `// N/A`
    }
  };

  return configs[provider] || configs.meta;
}

function simulateCall(provider, caller, dtmf) {
  const callSid = 'call_' + Math.random().toString(36).substr(2, 12);

  const configs = {
    vonage: {
      request: `// Vonage calls YOUR Answer URL when a call comes in:

GET https://YOUR-DOMAIN.com/webhooks/answer?
  conversation_uuid=CON-xxx&
  uuid=${callSid}&
  to=YOUR_VONAGE_NUMBER&
  from=${caller}`,
      response: `// Your server responds with NCCO (JSON):
HTTP/1.1 200 OK
Content-Type: application/json

[
  {
    "action": "talk",
    "text": "Welcome! Press 1 for sales, 2 for support.",
    "language": "en-IN",
    "style": 2
  },
  {
    "action": "input",
    "type": ["dtmf"],
    "dtmf": {
      "maxDigits": 1,
      "timeOut": 5
    },
    "eventUrl": ["https://YOUR-DOMAIN.com/webhooks/dtmf"]
  }
]

// After user presses "${dtmf}":
${dtmf === '1' ? `[{ "action": "connect", "endpoint": [{ "type": "phone", "number": "SALES_NUM" }] }]` :
  dtmf === '2' ? `[{ "action": "talk", "text": "Connecting you to support. Please hold." }]` :
  `[{ "action": "talk", "text": "Invalid selection. Goodbye!" }]`}`,
      webhook: `// Call Events → YOUR webhook:
POST https://YOUR-WEBHOOK-URL.com/webhooks/events

{
  "uuid": "${callSid}",
  "conversation_uuid": "CON-xxx",
  "status": "answered",
  "direction": "inbound",
  "from": "${caller}",
  "to": "YOUR_VONAGE_NUMBER",
  "dtmf": {
    "digits": "${dtmf}",
    "timed_out": false
  },
  "timestamp": "${new Date().toISOString()}"
}`
    },
    plivo: {
      request: `// Plivo calls YOUR Answer URL when a call comes in:

POST https://YOUR-DOMAIN.com/answer/
  CallUUID=${callSid}&
  From=sip:${caller}@phone&
  To=sip:YOUR_PLIVO_NUMBER@phone&
  Direction=inbound`,
      response: `// Your server responds with XML:
HTTP/1.1 200 OK
Content-Type: application/xml

<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <GetDigits action="https://YOUR-DOMAIN.com/handle-input/"
             method="POST" timeout="7" numDigits="1" retries="1">
    <Speak>Press 1 for sales. Press 2 for support.</Speak>
  </GetDigits>
  <Speak>No input received. Goodbye!</Speak>
</Response>

<!-- After user presses "${dtmf}": -->
${dtmf === '1' ? `<Response><Dial><Number>YOUR_SALES_NUMBER</Number></Dial></Response>` :
  dtmf === '2' ? `<Response><Speak>Connecting to support. Please hold.</Speak></Response>` :
  `<Response><Speak>Invalid input. Goodbye!</Speak></Response>`}`,
      webhook: `// Call Event Callback:
POST https://YOUR-WEBHOOK-URL.com/call-status

{
  "CallUUID": "${callSid}",
  "From": "${caller}",
  "To": "YOUR_PLIVO_NUMBER",
  "Status": "completed",
  "Direction": "inbound",
  "Digits": "${dtmf}",
  "Duration": "45",
  "BillDuration": "60",
  "TotalCost": "0.01000"
}`
    },
    exotel: {
      request: `// Exotel calls YOUR Answer URL when a call comes in:

POST https://YOUR-DOMAIN.com/exotel/answer
  CallSid=${callSid}&
  From=${caller}&
  To=YOUR_EXOPHONE&
  Direction=incoming`,
      response: `// Your server responds with ExoML (XML):
HTTP/1.1 200 OK
Content-Type: application/xml

<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather action="https://YOUR-DOMAIN.com/exotel/handle-input"
          method="POST" numDigits="1" timeout="5">
    <Say>Welcome! Press 1 for sales, press 2 for support.</Say>
  </Gather>
  <Say>Sorry, we didn't receive any input. Goodbye!</Say>
</Response>

<!-- After user presses "${dtmf}": -->
${dtmf === '1' ? `<Response><Dial><Number>YOUR_SALES_NUMBER</Number></Dial></Response>` :
  `<Response><Say>Connecting to support.</Say></Response>`}`,
      webhook: `// Passthru / Status Callback:
POST https://YOUR-WEBHOOK-URL.com/call-status

{
  "CallSid": "${callSid}",
  "From": "${caller}",
  "To": "YOUR_EXOPHONE",
  "Status": "completed",
  "Direction": "incoming",
  "Digits": "${dtmf}",
  "RecordingUrl": null,
  "StartTime": "${new Date().toISOString()}",
  "EndTime": "${new Date(Date.now() + 45000).toISOString()}"
}`
    },
    meta: {
      request: `// ❌ Meta WhatsApp Cloud API does NOT support voice calls.
// Use Vonage, Plivo, or Exotel for voice.`,
      response: `// N/A — Meta is WhatsApp messaging only.`,
      webhook: `// N/A`
    },
    msg91: {
      request: `// ⚠️ MSG91 has basic voice/OTP call support,
// but does NOT offer full webhook-controlled IVR.
// Consider Plivo, Vonage, or Exotel for voice.

POST https://control.msg91.com/api/v5/voice/flow
Content-Type: application/json
authkey: YOUR_AUTH_KEY

{
  "flow_id": "YOUR_FLOW_ID",
  "recipients": [
    { "mobiles": "${caller.replace('+', '')}" }
  ]
}`,
      response: `HTTP/1.1 200 OK

{
  "type": "success",
  "message": "Voice call initiated"
}`,
      webhook: `// MSG91 voice callbacks are limited.
// No full DTMF/IVR webhook control available.
// Use their dashboard flow builder instead.`
    }
  };

  return configs[provider] || configs.vonage;
}

// ── TYPEWRITER EFFECT ──────────────────────────────────────────────
function typewriterOutput(elementId, text) {
  const el = document.getElementById(elementId);
  el.textContent = '';
  el.classList.add('typing');

  let i = 0;
  const speed = 2; // ms per character
  const maxInstant = 200; // Show first N chars instantly for large texts

  if (text.length > maxInstant) {
    el.textContent = text.substring(0, maxInstant);
    i = maxInstant;
  }

  function type() {
    if (i < text.length) {
      el.textContent += text.charAt(i);
      i++;
      // Batch characters for speed
      const batch = Math.min(5, text.length - i);
      for (let j = 0; j < batch; j++) {
        el.textContent += text.charAt(i);
        i++;
      }
      setTimeout(type, speed);
    } else {
      el.classList.remove('typing');
    }
  }
  type();
}

// ── SCROLL ANIMATIONS ──────────────────────────────────────────────
function initScrollAnimations() {
  const observerOptions = {
    root: null,
    rootMargin: '0px',
    threshold: 0.1
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('animate-in');
        observer.unobserve(entry.target);
      }
    });
  }, observerOptions);

  // Observe animatable elements
  document.querySelectorAll(
    '.provider-card, .req-card, .verdict-card, .code-block, .test-panel, .test-output'
  ).forEach(el => {
    el.classList.add('animate-target');
    observer.observe(el);
  });
}

// ── ANIMATE SCORE METERS ON SCROLL ─────────────────────────────────
function animateScoreMeters() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const fills = entry.target.querySelectorAll('.score-meter__fill');
        fills.forEach(fill => {
          const width = fill.style.width;
          fill.style.width = '0%';
          setTimeout(() => {
            fill.style.width = width;
          }, 200);
        });
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.3 });

  document.querySelectorAll('.provider-card__score').forEach(el => {
    observer.observe(el);
  });
}
