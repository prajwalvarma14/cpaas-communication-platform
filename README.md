# ðŸ“¡ Autonomous Media & CPaaS Communication Platform

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg?logo=node.js)](https://nodejs.org/)
[![WhatsApp Cloud API](https://img.shields.io/badge/WhatsApp-Cloud_API-25d366.svg?logo=whatsapp)](https://developers.facebook.com/docs/whatsapp/cloud-api)
[![Twilio / CPaaS](https://img.shields.io/badge/Voice_&_SMS-Twilio_/_Exotel-red.svg)](https://www.twilio.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A unified **Omnichannel Communication Platform (CPaaS)** integrating **WhatsApp Cloud Messaging**, **Automated Voice Calling (IVR)**, and **SMS Gateways** behind an interactive web-based monitoring dashboard.

---

## ðŸ“– What This Code Is About

Modern enterprise workflows require automated, multi-channel customer communications (order alerts, verification OTPs, customer surveys, appointment reminders, and automated IVR follow-ups). Integrating separate provider APIs typically results in fragmented codebases.

This repository provides an integrated, production-tested solution:
1. **Interactive Control Dashboard (`index.html`, `app.js`, `styles.css`)**: A sleek, dark-themed command center to compose messages, trigger outbound phone calls with text-to-speech, dispatch SMS broadcasts, and monitor delivery statuses in real-time.
2. **WhatsApp Service (`Whatsapp/`)**: Express.js server interfacing with Meta's official WhatsApp Business Cloud API. Handles template messages, dynamic parameter interpolation, media payloads, and webhook event listeners for delivery and read receipts.
3. **Voice & IVR Calling Service (`Calling/`)**: Interactive voice response server supporting automated outbound calls, dynamic Text-To-Speech (TTS), interactive DTMF keypad collection (press 1 for sales, press 2 for support), and call recordings.
4. **SMS Gateway Service (`SMS/`)**: High-throughput transactional and promotional SMS broadcasting server with phone number validation and fallback mechanisms.

---

## ðŸ›ï¸ System Architecture

```mermaid
graph TD
    Dashboard[Web Command Dashboard - index.html / app.js] <--> API_Gateways
    
    subgraph Microservices Layer
        API_Gateways --> WA[WhatsApp Server - Port 3001]
        API_Gateways --> Call[Voice/IVR Server - Port 3002]
        API_Gateways --> SMS[SMS Gateway Server - Port 3003]
    end
    
    subgraph External Telecommunication Providers
        WA <--> Meta[Meta WhatsApp Cloud API]
        Call <--> Telco[Telephony Provider / Twilio]
        SMS <--> SMSC[SMS Provider Gateway]
    end
    
    Meta --> Recipients([End Customers])
    Telco --> Recipients
    SMSC --> Recipients
```

---

## ðŸ“‚ Codebase Tour

```
Code-To-Integrate-Autonomous-Media-Communication/
â”œâ”€â”€ index.html         # Frontend command dashboard
â”œâ”€â”€ styles.css         # Modern dark-mode styling & responsive layout
â”œâ”€â”€ app.js             # Client-side API dispatchers & status polling
â”œâ”€â”€ SETUP_GUIDE.md     # In-depth provider setup & troubleshooting guide
â”‚
â”œâ”€â”€ Whatsapp/          # WhatsApp Cloud API Microservice
â”‚   â”œâ”€â”€ server.js      # Express server, webhook verifier & message sender
â”‚   â”œâ”€â”€ package.json   # Dependencies (express, axios, dotenv)
â”‚   â””â”€â”€ .env.example   # Meta App ID, Access Token, Phone Number ID
â”‚
â”œâ”€â”€ Calling/           # Voice & IVR Microservice
â”‚   â”œâ”€â”€ server.js      # Telephony outbound calling & TwiML/IVR routes
â”‚   â”œâ”€â”€ package.json   # Dependencies
â”‚   â””â”€â”€ .env.example   # Telephony Account SID & Auth Token
â”‚
â””â”€â”€ SMS/               # SMS Broadcasting Microservice
    â”œâ”€â”€ server.js      # Fast transactional SMS dispatcher
    â”œâ”€â”€ package.json   # Dependencies
    â””â”€â”€ .env.example   # SMS provider credentials
```

---

## ðŸš€ How to Use It

For detailed configuration steps, refer to [SETUP_GUIDE.md](SETUP_GUIDE.md).

### Quickstart

#### 1. Setup Backend Services
```bash
# 1. WhatsApp Server
cd Whatsapp
npm install
cp .env.example .env
# Edit .env with your Meta credentials
node server.js

# 2. In a new terminal: Calling Server
cd ../Calling
npm install
cp .env.example .env
# Edit .env with your telephony credentials
node server.js

# 3. In a new terminal: SMS Server
cd ../SMS
npm install
cp .env.example .env
# Edit .env with your SMS credentials
node server.js
```

#### 2. Launch the Dashboard
Open `index.html` directly in any web browser, or serve it locally:
```bash
npx serve .
```

---

## ðŸ“„ License
MIT License Â© Prajwal Varma.