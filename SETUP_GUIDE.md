# 🚀 CPaaS Communication Platform — Complete Setup Guide

> **For AI Assistants**: If you are an AI analyzing this project, read this entire document carefully. It contains the complete architecture, API requirements, file locations, and step-by-step setup instructions for all three communication services.

---

## 📁 Project Architecture

```
Project Root/
├── index.html              ← Frontend dashboard (open in browser)
├── styles.css              ← Dashboard styles
├── app.js                  ← Dashboard interactivity logic
│
├── Whatsapp/               ← WhatsApp messaging server
│   ├── server.js           ← Main server code
│   ├── package.json        ← Dependencies
│   ├── .env.example        ← ⚠️ COPY TO .env AND FILL API KEYS
│   └── node_modules/       ← (created after npm install)
│
├── Calling/                ← Voice/Calling server (IVR)
│   ├── server.js           ← Main server code
│   ├── package.json        ← Dependencies
│   ├── .env.example        ← ⚠️ COPY TO .env AND FILL API KEYS
│   └── node_modules/       ← (created after npm install)
│
├── SMS/                    ← SMS messaging server
│   ├── server.js           ← Main server code
│   ├── package.json        ← Dependencies
│   ├── .env.example        ← ⚠️ COPY TO .env AND FILL API KEYS
│   └── node_modules/       ← (created after npm install)
│
└── SETUP_GUIDE.md          ← THIS FILE (you are reading it)
```

---

## 🔐 API Keys Summary — Quick Reference

| Service   | API Provider | Keys Needed | Where to Get Them |
|-----------|-------------|-------------|-------------------|
| **WhatsApp** | Meta (Facebook) | `PHONE_NUMBER_ID`, `ACCESS_TOKEN`, `VERIFY_TOKEN` | https://developers.facebook.com |
| **Calling**  | Plivo | `PLIVO_AUTH_ID`, `PLIVO_AUTH_TOKEN`, `PLIVO_PHONE_NUMBER` | https://console.plivo.com/dashboard/ |
| **SMS**      | Plivo | `PLIVO_AUTH_ID`, `PLIVO_AUTH_TOKEN`, `PLIVO_PHONE_NUMBER` | https://console.plivo.com/dashboard/ |

> **Note**: Calling and SMS both use Plivo, so the same Plivo credentials work for both. You only need ONE Plivo account.

---

## 📦 Prerequisites

Before starting, make sure you have:

1. **Node.js 18+** — Download from https://nodejs.org
2. **ngrok** — Download from https://ngrok.com (free account, needed to expose local servers to the internet for webhooks)
3. **A Meta Developer Account** (for WhatsApp) — https://developers.facebook.com
4. **A Plivo Account** (for Calling + SMS) — https://console.plivo.com (free trial with $10 credits)

---

## 📱 SERVICE 1: WhatsApp Server

### API Provider: Meta WhatsApp Cloud API
### Config File: `Whatsapp/.env.example` → copy to `Whatsapp/.env`

### Step-by-Step Setup

#### 1. Get API Keys from Meta

1. Go to https://developers.facebook.com
2. Click **"My Apps"** → **"Create App"**
3. Choose **"Business"** type → follow the wizard
4. In your app, go to **"Add Products"** → find **"WhatsApp"** → click **"Set Up"**
5. On the **WhatsApp → API Setup** page, you'll find:
   - **Phone Number ID** → Copy this
   - **Temporary Access Token** → Click **"Generate"** and copy it

#### 2. Configure the `.env` File

```bash
cd Whatsapp
copy .env.example .env
```

Open `Whatsapp/.env` in a text editor and replace:

```env
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# REPLACE THESE VALUES:
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PHONE_NUMBER_ID=123456789012345          ← Paste your Phone Number ID here
ACCESS_TOKEN=EAAxxxxxxxxxxxxxxx          ← Paste your Access Token here
VERIFY_TOKEN=my_custom_secret_string     ← Make up ANY secret string (you choose this)
```

#### 3. Install & Run

```bash
cd Whatsapp
npm install
npm run dev
```

#### 4. Set Up Webhook (ngrok)

```bash
# In a NEW terminal:
ngrok http 3000
```

Copy the `https://xxxxx.ngrok-free.app` URL, then:
1. Go to Meta Dashboard → WhatsApp → **Configuration**
2. Under **Webhook**, click **Edit**
3. **Callback URL**: `https://YOUR-NGROK-URL/webhook`
4. **Verify Token**: Enter the SAME string you put in `.env` as `VERIFY_TOKEN`
5. Click **Verify and Save**
6. Under **Webhook Fields**, subscribe to **"messages"**

#### 5. Test It

```bash
# Send a message:
curl -X POST http://localhost:3000/api/send \
  -H "Content-Type: application/json" \
  -d '{"to": "919876543210", "message": "Hello from my server!"}'
```

### WhatsApp API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| `GET`  | `/webhook` | Meta webhook verification |
| `POST` | `/webhook` | Receive incoming messages |
| `POST` | `/api/send` | Send text message |
| `POST` | `/api/send-media` | Send media (image/video/doc) |
| `GET`  | `/api/messages` | View message log |
| `GET`  | `/health` | Health check |

---

## 📞 SERVICE 2: Calling Server

### API Provider: Plivo
### Config File: `Calling/.env.example` → copy to `Calling/.env`

### Step-by-Step Setup

#### 1. Get API Keys from Plivo

1. Go to https://console.plivo.com and **sign up** (free, no credit card)
2. After signup, you land on the **Dashboard**
3. On the Dashboard page, you'll see:
   - **Auth ID** → Copy this (looks like `MAXXXXXXXXXXXXXXXXXX`)
   - **Auth Token** → Copy this (click "Show" to reveal)
4. Go to **Phone Numbers** → **Buy Numbers**
   - Buy a number with **Voice** capability (trial accounts get a free sandbox number)
   - Copy the phone number (format: `+1XXXXXXXXXX`)

#### 2. Configure the `.env` File

```bash
cd Calling
copy .env.example .env
```

Open `Calling/.env` and replace:

```env
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# REPLACE THESE VALUES:
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PLIVO_AUTH_ID=MAXXXXXXXXXXXXXXXXXX       ← Paste your Auth ID here
PLIVO_AUTH_TOKEN=YzRixxxxxxxxxxxxxxxxx   ← Paste your Auth Token here
PLIVO_PHONE_NUMBER=+14155551234          ← Paste your Plivo phone number here
PUBLIC_URL=https://xxxx.ngrok-free.app   ← Paste ngrok URL here (after step 4)
SALES_NUMBER=+919876543210              ← Your sales phone number
SUPPORT_NUMBER=+919876543211            ← Your support phone number
```

#### 3. Install & Run

```bash
cd Calling
npm install
npm run dev
```

#### 4. Set Up Webhook (ngrok)

```bash
# In a NEW terminal:
ngrok http 3001
```

Copy the `https://xxxxx.ngrok-free.app` URL, then:
1. **Update `.env`**: Set `PUBLIC_URL=https://YOUR-NGROK-URL`
2. **Restart the server** (Ctrl+C, then `npm run dev`)
3. Go to Plivo Dashboard → **Phone Numbers** → Click your number
4. Set **Answer URL** to: `https://YOUR-NGROK-URL/answer` (Method: POST)
5. Set **Hangup URL** to: `https://YOUR-NGROK-URL/call-status` (Method: POST)
6. Click **Update**

#### 5. Test It

```bash
# Make an outbound call:
curl -X POST http://localhost:3001/api/call \
  -H "Content-Type: application/json" \
  -d '{"to": "+919876543210"}'
```

### Calling IVR Flow

```
Incoming Call → "Welcome to our business!"
  ├── [Press 1] → Connect to Sales number
  ├── [Press 2] → Connect to Support number
  ├── [Press 3] → Hear business hours
  └── [Press 0] → Leave a voicemail
```

### Calling API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| `POST` | `/answer` | Handle incoming calls (Plivo webhook) |
| `POST` | `/handle-input` | Process keypad presses |
| `POST` | `/recording-callback` | Receive voicemails |
| `POST` | `/call-status` | Call status events |
| `POST` | `/api/call` | Make outbound call |
| `GET`  | `/api/calls` | View call history |
| `GET`  | `/api/recordings` | View voicemails |
| `GET`  | `/health` | Health check |

---

## 💬 SERVICE 3: SMS Server

### API Provider: Plivo (same account as Calling)
### Config File: `SMS/.env.example` → copy to `SMS/.env`

### Step-by-Step Setup

#### 1. Get API Keys from Plivo

**Same credentials as Calling!** If you already set up the Calling server:
- Use the SAME `PLIVO_AUTH_ID` and `PLIVO_AUTH_TOKEN`
- You need an **SMS-enabled** phone number (may be the same or different number)

If new:
1. Go to https://console.plivo.com → sign up
2. Dashboard shows **Auth ID** and **Auth Token**
3. Go to **Phone Numbers** → **Buy Numbers** → buy one with **SMS** capability

#### 2. Configure the `.env` File

```bash
cd SMS
copy .env.example .env
```

Open `SMS/.env` and replace:

```env
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# REPLACE THESE VALUES:
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PLIVO_AUTH_ID=MAXXXXXXXXXXXXXXXXXX       ← Paste your Auth ID here
PLIVO_AUTH_TOKEN=YzRixxxxxxxxxxxxxxxxx   ← Paste your Auth Token here
PLIVO_PHONE_NUMBER=+14155551234          ← Paste your SMS-enabled number here
PUBLIC_URL=https://xxxx.ngrok-free.app   ← Paste ngrok URL (for receiving SMS)
```

#### 3. Install & Run

```bash
cd SMS
npm install
npm run dev
```

#### 4. Set Up Webhook for Incoming SMS (ngrok)

```bash
# In a NEW terminal:
ngrok http 3002
```

Copy the `https://xxxxx.ngrok-free.app` URL, then:
1. Go to Plivo Dashboard → **Phone Numbers** → Click your number
2. Set **Message URL** to: `https://YOUR-NGROK-URL/webhook/inbound` (Method: POST)
3. Click **Update**

#### 5. Test It

```bash
# Send an SMS:
curl -X POST http://localhost:3002/api/send \
  -H "Content-Type: application/json" \
  -d '{"to": "+919876543210", "message": "Hello via SMS!"}'

# Send bulk SMS:
curl -X POST http://localhost:3002/api/send-bulk \
  -H "Content-Type: application/json" \
  -d '{"recipients": ["+919876543210", "+919876543211"], "message": "Bulk hello!"}'
```

### SMS API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| `POST` | `/api/send` | Send single SMS |
| `POST` | `/api/send-bulk` | Send SMS to multiple numbers |
| `POST` | `/webhook/inbound` | Receive incoming SMS (Plivo webhook) |
| `POST` | `/webhook/status` | Delivery status updates |
| `GET`  | `/api/messages` | View message log |
| `GET`  | `/api/delivery` | View delivery reports |
| `GET`  | `/health` | Health check |

---

## ⚡ Quick Start — Run All 3 Servers

Open 3 terminals (or use tmux/screen):

```bash
# Terminal 1 — WhatsApp (port 3000)
cd Whatsapp && npm install && npm run dev

# Terminal 2 — Calling (port 3001)
cd Calling && npm install && npm run dev

# Terminal 3 — SMS (port 3002)
cd SMS && npm install && npm run dev
```

Open 3 more terminals for ngrok tunnels:

```bash
# Terminal 4
ngrok http 3000

# Terminal 5
ngrok http 3001

# Terminal 6
ngrok http 3002
```

> **Pro Tip**: Use `ngrok start --all` with a config file to run all tunnels at once.

---

## 🔧 Complete API Key Map

### Where to Paste Each Key (File-by-File)

#### File: `Whatsapp/.env`
| Variable | Value | Where to Get |
|----------|-------|--------------|
| `PHONE_NUMBER_ID` | Your WhatsApp phone number ID | Meta Dashboard → WhatsApp → API Setup |
| `ACCESS_TOKEN` | Temporary or permanent token | Meta Dashboard → WhatsApp → API Setup → Generate |
| `VERIFY_TOKEN` | Any string you make up | You decide! (e.g., `my_secret_token_2024`) |
| `FORWARD_WEBHOOK_URL` | (Optional) External URL | Your own server/webhook URL |
| `PORT` | `3000` (default) | Change if port is busy |

#### File: `Calling/.env`
| Variable | Value | Where to Get |
|----------|-------|--------------|
| `PLIVO_AUTH_ID` | `MAXXXXXXXXXXXXXXXXXX` | Plivo Dashboard → Auth Credentials |
| `PLIVO_AUTH_TOKEN` | Long alphanumeric string | Plivo Dashboard → Auth Credentials |
| `PLIVO_PHONE_NUMBER` | `+1XXXXXXXXXX` | Plivo Dashboard → Phone Numbers |
| `PUBLIC_URL` | `https://xxx.ngrok-free.app` | From ngrok after starting it |
| `SALES_NUMBER` | Your sales phone | Any phone number for routing |
| `SUPPORT_NUMBER` | Your support phone | Any phone number for routing |
| `PORT` | `3001` (default) | Change if port is busy |

#### File: `SMS/.env`
| Variable | Value | Where to Get |
|----------|-------|--------------|
| `PLIVO_AUTH_ID` | `MAXXXXXXXXXXXXXXXXXX` | Plivo Dashboard → Auth Credentials |
| `PLIVO_AUTH_TOKEN` | Long alphanumeric string | Plivo Dashboard → Auth Credentials |
| `PLIVO_PHONE_NUMBER` | `+1XXXXXXXXXX` (SMS-enabled) | Plivo Dashboard → Phone Numbers |
| `PUBLIC_URL` | `https://xxx.ngrok-free.app` | From ngrok after starting it |
| `FORWARD_WEBHOOK_URL` | (Optional) External URL | Your own server/webhook URL |
| `PORT` | `3002` (default) | Change if port is busy |

---

## 🔗 API Provider Registration Links

| Provider | Sign Up URL | Free Tier | What It's Used For |
|----------|------------|-----------|-------------------|
| **Meta (Facebook)** | https://developers.facebook.com | ✅ Free (1,000 free conversations/month) | WhatsApp messaging |
| **Plivo** | https://console.plivo.com | ✅ $10 trial credits | Voice calls + SMS |
| **ngrok** | https://ngrok.com | ✅ Free tier available | Expose local servers to internet |

---

## 🐛 Troubleshooting

### WhatsApp Issues
| Problem | Solution |
|---------|----------|
| Webhook verification fails | Make sure `VERIFY_TOKEN` in `.env` matches what you entered in Meta Dashboard |
| Messages not sending | Access Token may have expired (test tokens last 24 hours). Generate a new one. |
| "Phone Number ID" error | Double-check the ID from Meta Dashboard → WhatsApp → API Setup |

### Calling Issues
| Problem | Solution |
|---------|----------|
| Calls not reaching server | Verify Answer URL in Plivo Dashboard matches your ngrok URL + `/answer` |
| "Client not initialized" | Check `PLIVO_AUTH_ID` and `PLIVO_AUTH_TOKEN` are correct in `.env` |
| IVR not responding | Make sure `PUBLIC_URL` in `.env` matches your current ngrok URL (it changes each restart) |

### SMS Issues
| Problem | Solution |
|---------|----------|
| SMS not sending | Verify your Plivo number has **SMS capability** (not just voice) |
| Not receiving SMS | Set **Message URL** in Plivo Dashboard to `https://YOUR-NGROK/webhook/inbound` |
| "Client not initialized" | Check `PLIVO_AUTH_ID` and `PLIVO_AUTH_TOKEN` in `.env` |

### General Issues
| Problem | Solution |
|---------|----------|
| `npm install` fails | Make sure Node.js 18+ is installed: `node --version` |
| Port already in use | Change `PORT` in `.env` to a different number |
| ngrok not working | Make sure you signed up at ngrok.com and ran `ngrok config add-authtoken YOUR_TOKEN` |

---

## 📊 Port Allocation

| Server | Default Port | Config Variable |
|--------|-------------|-----------------|
| WhatsApp | `3000` | `Whatsapp/.env → PORT` |
| Calling | `3001` | `Calling/.env → PORT` |
| SMS | `3002` | `SMS/.env → PORT` |
| Frontend Dashboard | Open `index.html` in browser | No server needed |

---

## 🏗️ Technology Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **WhatsApp API**: Meta WhatsApp Cloud API (v17.0)
- **Voice/SMS API**: Plivo Node.js SDK (v4.58.0)
- **Tunneling**: ngrok (for webhook exposure)
- **Frontend**: Vanilla HTML/CSS/JS

---

> **🤖 AI Analysis Note**: This project is a CPaaS (Communication Platform as a Service) comparison dashboard with fully functional backend servers for WhatsApp, Voice Calling, and SMS. Each server is independent, self-contained in its own folder, and uses environment variables for configuration. No API keys are hardcoded. The frontend (`index.html`) is a static comparison dashboard that can be opened directly in a browser without any server.
