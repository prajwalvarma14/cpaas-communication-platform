require('dotenv').config();
const express = require('express');
const cors = require('cors');
const plivo = require('plivo');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const PORT = process.env.PORT || 3001;
const AUTH_ID = process.env.PLIVO_AUTH_ID;
const AUTH_TOKEN = process.env.PLIVO_AUTH_TOKEN;
const PUBLIC_URL = process.env.PUBLIC_URL;

let plivoClient = null;
if (AUTH_ID && AUTH_ID !== 'YOUR_AUTH_ID_HERE' && AUTH_TOKEN && AUTH_TOKEN !== 'YOUR_AUTH_TOKEN_HERE') {
    plivoClient = new plivo.Client(AUTH_ID, AUTH_TOKEN);
}

// In-memory data stores
const MAX_CALLS = 200;
const callsList = [];
const recordingsList = [];

// Helper to add call to history
function addCallRecord(callData) {
    callsList.unshift(callData);
    if (callsList.length > MAX_CALLS) {
        callsList.pop();
    }
}

// ═══════════════════════════════════════════════════
//  📞 ANSWER INCOMING CALLS
// ═══════════════════════════════════════════════════
app.post('/answer', (req, res) => {
    const from = req.body.From || 'Unknown';
    const to = req.body.To || 'Unknown';
    const callUuid = req.body.CallUUID || 'Unknown';
    const direction = req.body.Direction || 'inbound';
    const time = new Date().toISOString().replace('T', ' ').substring(0, 19);

    console.log(`
📞 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   📲 Incoming Call!
   From: ${from}
   To:   ${to}
   UUID: ${callUuid}
   Time: ${time}
📞 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);

    addCallRecord({
        uuid: callUuid,
        from: from,
        to: to,
        direction: direction,
        status: 'ringing',
        duration: 0,
        timestamp: new Date().toISOString()
    });

    const response = new plivo.Response();

    const getDigits = response.addGetDigits({
        action: `${PUBLIC_URL}/handle-input`,
        method: 'POST',
        timeout: 7,
        numDigits: 1,
        retries: 1
    });

    getDigits.addSpeak('Welcome to our business! Press 1 for sales. Press 2 for support. Press 3 for business hours. Or press 0 to leave a voicemail.', {
        language: 'en-US',
        voice: 'Woman'
    });

    response.addSpeak('Sorry, I didn\'t catch that. Please call again.', {
        language: 'en-US',
        voice: 'Woman'
    });

    res.set({ 'Content-Type': 'application/xml' });
    res.send(response.toXML());
});

// ═══════════════════════════════════════════════════
//  🔢 HANDLE DTMF INPUT
// ═══════════════════════════════════════════════════
app.post('/handle-input', (req, res) => {
    const digits = req.body.Digits;
    const from = req.body.From;
    
    console.log(`🔢 Caller pressed: ${digits || 'None'}`);

    const response = new plivo.Response();

    if (digits === '1') {
        const salesNumber = process.env.SALES_NUMBER || '+1234567890';
        console.log(`📞 Connecting to sales: ${salesNumber}`);
        response.addSpeak('Connecting you to sales.', { language: 'en-US', voice: 'Woman' });
        const dial = response.addDial({ callerId: process.env.PLIVO_PHONE_NUMBER, timeout: 20 });
        dial.addNumber(salesNumber);
    } else if (digits === '2') {
        const supportNumber = process.env.SUPPORT_NUMBER || '+1234567890';
        console.log(`📞 Connecting to support: ${supportNumber}`);
        response.addSpeak('Connecting you to support.', { language: 'en-US', voice: 'Woman' });
        const dial = response.addDial({ callerId: process.env.PLIVO_PHONE_NUMBER, timeout: 20 });
        dial.addNumber(supportNumber);
    } else if (digits === '3') {
        console.log(`🕒 Playing business hours`);
        response.addSpeak('Our business hours are Monday through Friday, 9 AM to 5 PM Eastern Time.', { language: 'en-US', voice: 'Woman' });
    } else if (digits === '0') {
        console.log(`🎙️ Prompting for voicemail`);
        response.addSpeak('Please leave a message after the beep. Press any key when you are done.', { language: 'en-US', voice: 'Woman' });
        response.addRecord({
            action: `${PUBLIC_URL}/recording-callback`,
            method: 'POST',
            maxLength: 60,
            playBeep: true
        });
    } else {
        console.log(`❌ Invalid input: ${digits}`);
        response.addSpeak('Invalid input. Goodbye.', { language: 'en-US', voice: 'Woman' });
        response.addHangup();
    }

    res.set({ 'Content-Type': 'application/xml' });
    res.send(response.toXML());
});

// ═══════════════════════════════════════════════════
//  🎙️ HANDLE VOICEMAIL RECORDING
// ═══════════════════════════════════════════════════
app.post('/recording-callback', (req, res) => {
    const recordUrl = req.body.RecordUrl;
    const recordDuration = req.body.RecordingDuration;
    const callUuid = req.body.CallUUID;
    const from = req.body.From;

    console.log(`🎙️ Recording received! URL: ${recordUrl} | Duration: ${recordDuration}s`);

    recordingsList.push({
        callUuid,
        from,
        url: recordUrl,
        duration: recordDuration,
        timestamp: new Date().toISOString()
    });

    const response = new plivo.Response();
    response.addSpeak('Your message has been saved. Thank you and goodbye.', { language: 'en-US', voice: 'Woman' });
    response.addHangup();

    res.set({ 'Content-Type': 'application/xml' });
    res.send(response.toXML());
});

// ═══════════════════════════════════════════════════
//  📊 CALL STATUS WEBHOOK
// ═══════════════════════════════════════════════════
app.post('/call-status', (req, res) => {
    const callUuid = req.body.CallUUID;
    const status = req.body.CallStatus;
    const duration = req.body.Duration;
    const from = req.body.From;

    console.log(`📊 Call ${callUuid} from ${from} status: ${status} (Duration: ${duration || 0}s)`);

    // Update in-memory list
    const callIndex = callsList.findIndex(c => c.uuid === callUuid);
    if (callIndex !== -1) {
        callsList[callIndex].status = status;
        callsList[callIndex].duration = duration;
    } else {
        addCallRecord({
            uuid: callUuid,
            from: req.body.From,
            to: req.body.To,
            direction: req.body.Direction,
            status: status,
            duration: duration,
            timestamp: new Date().toISOString()
        });
    }

    res.sendStatus(200);
});

// ═══════════════════════════════════════════════════
//  🚀 OUTBOUND CALL API
// ═══════════════════════════════════════════════════
app.post('/api/call', async (req, res) => {
    if (!plivoClient) {
        return res.status(500).json({ error: 'Plivo Client not initialized. Check credentials.' });
    }

    try {
        const { to, answer_url } = req.body;
        
        if (!to) {
            return res.status(400).json({ error: 'Missing "to" phone number' });
        }

        const answerUrl = answer_url || `${PUBLIC_URL}/outbound-answer`;
        
        console.log(`🚀 Making outbound call to: ${to}`);

        const response = await plivoClient.calls.create(
            process.env.PLIVO_PHONE_NUMBER,
            to,
            answerUrl,
            {
                method: 'GET'
            }
        );

        res.json({ success: true, message: 'Call initiated', uuid: response.requestUuid });
    } catch (error) {
        console.error('❌ Error making outbound call:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// ═══════════════════════════════════════════════════
//  🗣️ DEFAULT ANSWER FOR OUTBOUND CALLS
// ═══════════════════════════════════════════════════
app.get('/outbound-answer', (req, res) => {
    const response = new plivo.Response();
    response.addSpeak('Hello! This is an automated call from your application.', { language: 'en-US', voice: 'Woman' });
    
    res.set({ 'Content-Type': 'application/xml' });
    res.send(response.toXML());
});

// ═══════════════════════════════════════════════════
//  📜 CALL HISTORY API
// ═══════════════════════════════════════════════════
app.get('/api/calls', (req, res) => {
    res.json(callsList);
});

// ═══════════════════════════════════════════════════
//  📼 RECORDINGS API
// ═══════════════════════════════════════════════════
app.get('/api/recordings', (req, res) => {
    res.json(recordingsList);
});

// ═══════════════════════════════════════════════════
//  🏥 HEALTH CHECK
// ═══════════════════════════════════════════════════
app.get('/health', (req, res) => {
    res.json({
        status: 'up',
        uptime: process.uptime(),
        configured: !!plivoClient
    });
});

// ═══════════════════════════════════════════════════
//  📖 ROOT / ENDPOINTS DOCUMENTATION
// ═══════════════════════════════════════════════════
app.get('/', (req, res) => {
    res.json({
        name: 'Plivo Voice Server',
        endpoints: {
            'POST /answer': 'Handle incoming calls (Plivo webhook)',
            'POST /handle-input': 'Process DTMF input',
            'POST /recording-callback': 'Receive voicemail recordings',
            'POST /call-status': 'Call status events',
            'POST /api/call': 'Make outbound call',
            'GET /api/calls': 'View call history',
            'GET /api/recordings': 'View recordings',
            'GET /health': 'Health check'
        }
    });
});

// Start Server
app.listen(PORT, () => {
    console.log(`
🟢 Plivo Voice Server running on port ${PORT}
📋 Endpoints:
   POST /answer              → Handle incoming calls (Plivo webhook)
   POST /handle-input        → Process DTMF input
   POST /recording-callback  → Receive voicemail recordings
   POST /call-status         → Call status events
   POST /api/call            → Make outbound call
   GET  /api/calls           → View call history
   GET  /api/recordings      → View recordings
   GET  /health              → Health check

⚠️  Remember to:
   1. Set up ngrok: ngrok http ${PORT}
   2. In Plivo Dashboard → Phone Numbers → Your Number
      Set Answer URL to: \${PUBLIC_URL}/answer
   3. Set Hangup URL to: \${PUBLIC_URL}/call-status
`);
});
