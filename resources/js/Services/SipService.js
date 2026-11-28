import JsSIP from 'jssip';
import axios from 'axios';

// DTMF audio frequencies (Dual-Tone Multi-Frequency standard)
const DTMF_FREQS = {
    '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
    '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
    '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
    '*': [941, 1209], '0': [941, 1336], '#': [941, 1477],
};

// Enable verbose JsSIP debug logs in console
try {
    JsSIP.debug.enable('JsSIP:*');
} catch (e) {}

class SipService {
    constructor(audioElementId = 'webrtc-sip-remote-audio', serviceName = 'default') {
        this.audioElementId = audioElementId;
        this.serviceName = serviceName;
        this.ua = null;
        this.session = null;
        this.activeAccount = null;
        this.regStatus = 'unregistered'; // 'unregistered' | 'connecting' | 'registered' | 'registrationFailed'
        this.callState = 'idle'; // 'idle' | 'calling' | 'incoming' | 'connected' | 'ended'
        this.callDirection = null; // 'incoming' | 'outgoing' | null
        this.remoteCaller = null;
        this.callDuration = 0;
        this.callTimer = null;
        this.isMuted = false;
        this.isOnHold = false;
        this.lastError = null;

        this.listeners = new Set();
        this.audioCtx = null;
        this.ringbackOsc = null;
        this.incomingRingtoneTimer = null;

        // Ensure remote audio element exists
        this.initAudioElement();
    }

    initAudioElement() {
        if (typeof document === 'undefined') return;
        let el = document.getElementById(this.audioElementId);
        if (!el) {
            el = document.createElement('audio');
            el.id = this.audioElementId;
            el.autoplay = true;
            el.playsInline = true;
            el.style.display = 'none';
            document.body.appendChild(el);
        }
        this.audioElement = el;
    }

    subscribe(listener) {
        this.listeners.add(listener);
        // immediately push current state
        listener(this.getState());
        return () => this.listeners.delete(listener);
    }

    notify() {
        const state = this.getState();
        for (const listener of this.listeners) {
            try {
                listener(state);
            } catch (err) {
                console.error('SIP service listener error:', err);
            }
        }
    }

    getState() {
        return {
            regStatus: this.regStatus,
            callState: this.callState,
            callDirection: this.callDirection,
            remoteCaller: this.remoteCaller,
            callDuration: this.callDuration,
            isMuted: this.isMuted,
            isOnHold: this.isOnHold,
            lastError: this.lastError,
            activeAccount: this.activeAccount,
        };
    }

    getAudioContext() {
        if (typeof window === 'undefined') return null;
        if (!this.audioCtx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.audioCtx = new AudioCtx();
            }
        }
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
        return this.audioCtx;
    }

    playDtmfTone(char) {
        const freqs = DTMF_FREQS[char];
        if (!freqs) return;
        try {
            const ctx = this.getAudioContext();
            if (!ctx) return;

            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();

            osc1.type = 'sine';
            osc1.frequency.value = freqs[0];
            osc2.type = 'sine';
            osc2.frequency.value = freqs[1];

            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);

            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);

            osc1.start();
            osc2.start();
            osc1.stop(ctx.currentTime + 0.16);
            osc2.stop(ctx.currentTime + 0.16);
        } catch (e) {}
    }

    startRingbackTone() {
        try {
            const ctx = this.getAudioContext();
            if (!ctx) return;
            this.stopRingbackTone();

            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();

            osc1.type = 'sine';
            osc1.frequency.value = 440;
            osc2.type = 'sine';
            osc2.frequency.value = 480;

            gain.gain.setValueAtTime(0.05, ctx.currentTime);
            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);

            osc1.start();
            osc2.start();
            this.ringbackOsc = { osc1, osc2, gain };
        } catch (e) {}
    }

    stopRingbackTone() {
        if (this.ringbackOsc) {
            try {
                this.ringbackOsc.osc1.stop();
                this.ringbackOsc.osc2.stop();
            } catch (e) {}
            this.ringbackOsc = null;
        }
    }

    startIncomingRingtone() {
        this.stopIncomingRingtone();
        const playBeep = () => {
            try {
                const ctx = this.getAudioContext();
                if (!ctx) return;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
                osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.12); // E5
                osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.24); // G5
                gain.gain.setValueAtTime(0.12, ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start();
                osc.stop(ctx.currentTime + 0.65);
            } catch (e) {}
        };
        playBeep();
        this.incomingRingtoneTimer = setInterval(playBeep, 2000);
    }

    stopIncomingRingtone() {
        if (this.incomingRingtoneTimer) {
            clearInterval(this.incomingRingtoneTimer);
            this.incomingRingtoneTimer = null;
        }
    }

    stopAllAudio() {
        this.stopRingbackTone();
        this.stopIncomingRingtone();
    }

    startTimer() {
        this.callDuration = 0;
        if (this.callTimer) clearInterval(this.callTimer);
        this.callTimer = setInterval(() => {
            this.callDuration += 1;
            this.notify();
        }, 1000);
    }

    stopTimer() {
        if (this.callTimer) {
            clearInterval(this.callTimer);
            this.callTimer = null;
        }
    }

    connect(account) {
        if (!account || !account.extension) return;
        // Avoid duplicate initialization if already connected with same account
        if (
            this.ua &&
            this.activeAccount &&
            this.activeAccount.id === account.id &&
            (this.regStatus === 'registered' || this.regStatus === 'connecting')
        ) {
            return;
        }

        this.disconnect();
        this.activeAccount = account;
        this.regStatus = 'connecting';
        this.lastError = null;
        this.notify();

        const extension = String(account.extension).trim();
        const sipServer = account.sip_server || '2sc-wa.bdpbx.com';
        let websocketUrl = account.websocket_url ? String(account.websocket_url).trim() : '';

        // Auto-resolve WebRTC WebSocket URL for multi-server PBX support
        const proto = (typeof window !== 'undefined' && window.location.protocol === 'https:') ? 'wss:' : 'ws:';
        const host = typeof window !== 'undefined' ? window.location.host : 'cb.softcents.com';

        if (sipServer === '2sc.bdpbx.com') {
            // Use dedicated port-443 proxy to avoid non-standard port 7443 ISP/browser block
            websocketUrl = `${proto}//${host}/sip-2sc-ws`;
        } else if (sipServer.includes('wa') || sipServer.includes('page') || sipServer === '51.79.248.157') {
            websocketUrl = `${proto}//${host}/sip-ws`;
        } else if (!websocketUrl || websocketUrl.includes('cb.softcents.com/sip-ws') || websocketUrl.includes('/wss')) {
            const extPort = account.port && Number(account.port) !== 5060 ? account.port : 7443;
            websocketUrl = `${proto}//${host}/sip-proxy/${sipServer}/${extPort}`;
        }
        const password = account.password || '';

        try {
            const socket = new JsSIP.WebSocketInterface(websocketUrl);
            const configuration = {
                sockets: [socket],
                uri: `sip:${extension}@${sipServer}`,
                password: password,
                display_name: account.display_name || `Ext ${extension}`,
                register: true,
                session_timers: false,
                connection_recovery_min_interval: 2,
                connection_recovery_max_interval: 30,
            };

            const ua = new JsSIP.UA(configuration);

            ua.on('connecting', () => {
                this.regStatus = 'connecting';
                this.notify();
            });

            ua.on('connected', () => {
                this.notify();
            });

            ua.on('disconnected', () => {
                this.regStatus = 'unregistered';
                this.notify();
            });

            ua.on('registered', () => {
                this.regStatus = 'registered';
                this.lastError = null;
                this.notify();
            });

            ua.on('unregistered', () => {
                this.regStatus = 'unregistered';
                this.notify();
            });

            ua.on('registrationFailed', (e) => {
                this.regStatus = 'registrationFailed';
                let causeMsg = e?.cause || 'Registration Failed';
                if (causeMsg === 'SIP Failure Code') {
                    causeMsg = 'SIP connection failed (Server response error). Retrying...';
                }
                this.lastError = causeMsg;
                this.notify();

                if (this.retryTimer) clearTimeout(this.retryTimer);
                this.retryTimer = setTimeout(() => {
                    if (this.activeAccount && this.regStatus === 'registrationFailed') {
                        this.connect(this.activeAccount);
                    }
                }, 4000);
            });

            ua.on('newRTCSession', ({ session }) => {
                this.handleNewRTCSession(session);
            });

            this.ua = ua;
            ua.start();
        } catch (err) {
            console.error('Failed to initialize JsSIP UA:', err);
            this.regStatus = 'registrationFailed';
            this.lastError = err.message || 'Initialization error';
            this.notify();
        }
    }

    disconnect() {
        if (this.retryTimer) {
            clearTimeout(this.retryTimer);
            this.retryTimer = null;
        }
        if (this.session) {
            try { this.session.terminate(); } catch (e) {}
            this.session = null;
        }
        if (this.ua) {
            try {
                this.ua.stop();
            } catch (e) {}
            this.ua = null;
        }
        this.stopAllAudio();
        this.stopTimer();
        this.callState = 'idle';
        this.callDirection = null;
        this.remoteCaller = null;
        this.regStatus = 'unregistered';
        this.notify();
    }

    handleNewRTCSession(session) {
        // If already in a call, reject new one as busy
        if (this.session && this.callState !== 'idle') {
            session.terminate({ status_code: 486, reason_phrase: 'Busy Here' });
            return;
        }

        this.session = session;
        this.isMuted = false;
        this.isOnHold = false;
        this.lastError = null;
        this.currentCallId = 'sip_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);

        if (session.direction === 'incoming') {
            this.callDirection = 'incoming';
            this.callState = 'incoming';
            this.remoteCaller = session.remote_identity?.uri?.user || session.remote_identity?.display_name || 'Incoming Caller';
            this.startIncomingRingtone();
            this.notify();
        } else {
            this.callDirection = 'outgoing';
            this.callState = 'calling';
            this.remoteCaller = session.remote_identity?.uri?.user || session.remote_identity?.display_name || 'Calling...';
            this.startRingbackTone();
            this.notify();
        }

        session.on('peerconnection', ({ peerconnection }) => {
            peerconnection.addEventListener('track', (e) => {
                this.initAudioElement();
                if (this.audioElement && e.streams && e.streams[0]) {
                    this.audioElement.srcObject = e.streams[0];
                    this.audioElement.play().catch(err => {
                        console.warn('Playback error (user interaction might be needed):', err);
                    });
                }
            });
        });

        session.on('progress', () => {
            if (session.direction === 'outgoing') {
                this.callState = 'calling';
                this.notify();
            }
        });

        session.on('accepted', () => {
            this.stopAllAudio();
            this.callState = 'connected';
            this.startTimer();
            this.notify();
        });

        session.on('confirmed', () => {
            this.stopAllAudio();
            this.callState = 'connected';
            if (!this.callTimer) this.startTimer();
            this.notify();
        });

        session.on('ended', () => {
            this.cleanupCall('ended');
        });

        session.on('failed', (e) => {
            console.error('SIP Call failed event:', e);
            let msg = 'Call Failed';
            const cause = e?.cause;
            const warningHeader = e?.response?.getHeader ? (e.response.getHeader('Warning') || '') : '';
            const reasonPhrase = e?.response?.reason_phrase || '';

            if ((warningHeader && warningHeader.toLowerCase().includes('permission')) || (reasonPhrase && reasonPhrase.toLowerCase().includes('permission'))) {
                msg = 'Meta Policy: Recipient has not granted call permission. Customer must message or call your WhatsApp line first.';
            } else if ((warningHeader && warningHeader.toLowerCase().includes('duplicate')) || (reasonPhrase && reasonPhrase.toLowerCase().includes('duplicate'))) {
                msg = 'A call with this number is already ongoing.';
            } else if (cause === 'User Denied Media Access') {
                msg = 'Microphone permission denied. Please allow microphone in browser.';
            } else if (cause === 'Canceled') {
                msg = 'Call canceled';
            } else if (cause === 'Rejected') {
                if (warningHeader) {
                    const cleaned = String(warningHeader).replace(/^[0-9\s]+[^\s]+\s+/, '').replace(/"/g, '');
                    msg = `Call rejected: ${cleaned}`;
                } else if (reasonPhrase) {
                    msg = `Call rejected: ${reasonPhrase}`;
                } else {
                    msg = 'Call rejected by recipient or WhatsApp gateway';
                }
            } else if (cause === 'Unavailable' || cause === 'Not Found') {
                msg = 'Number unavailable or unreachable';
            } else if (cause === 'Busy') {
                msg = 'User busy';
            } else if (cause) {
                msg = `Call failed (${cause})`;
            }
            this.lastError = msg;
            this.cleanupCall('ended');
        });
    }

    cleanupCall(finalState = 'ended') {
        const duration = this.callDuration || 0;
        const dir = this.callDirection;
        const remote = this.remoteCaller;
        const service = this.serviceName;
        const status = duration > 0 ? 'completed' : (finalState === 'ended' ? 'completed' : 'missed');
        const activeAcc = this.activeAccount;
        const currentCallId = this.currentCallId || ('sip_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7));

        if (dir && remote && remote !== 'Incoming Caller' && remote !== 'Calling...') {
            const channel = service === 'whatsapp' ? 'whatsapp' : (service === 'messenger' ? 'messenger' : 'sip');
            const direction = dir === 'incoming' ? 'inbound' : 'outbound';
            const callerNum = direction === 'inbound' ? remote : (activeAcc?.extension || 'Ext');
            const recipientNum = direction === 'outbound' ? remote : (activeAcc?.extension || 'Ext');
            const callerName = direction === 'inbound' ? (remote || 'Incoming Call') : (service === 'whatsapp' ? 'WhatsApp Outbound' : 'SIP Outbound');

            axios.post('/app/inbox/sip/call-history', {
                channel: channel,
                direction: direction,
                call_id: currentCallId,
                number: remote,
                caller_number: callerNum,
                recipient_number: recipientNum,
                caller_name: callerName,
                status: status,
                duration: duration,
            }).catch(() => {});
        }

        this.currentCallId = null;
        this.stopAllAudio();
        this.stopTimer();
        this.callState = finalState;
        this.notify();

        setTimeout(() => {
            this.callState = 'idle';
            this.callDirection = null;
            this.remoteCaller = null;
            this.callDuration = 0;
            this.session = null;
            this.isMuted = false;
            this.isOnHold = false;
            this.notify();
        }, 1200);
    }

    async call(destination) {
        if (!this.ua) {
            this.lastError = 'SIP Line not connected. Please wait a moment.';
            this.notify();
            return false;
        }

        if (this.callState !== 'idle') {
            return false;
        }

        let cleanDest = String(destination || '').replace(/[\s\-\(\)\.]/g, '').trim();
        if (!cleanDest) return false;

        const sipServer = this.activeAccount?.sip_server || '2sc-wa.bdpbx.com';
        const targetUri = cleanDest.includes('@') ? cleanDest : `sip:${cleanDest}@${sipServer}`;

        this.getAudioContext();

        let localMediaStream = null;
        if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
            try {
                localMediaStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            } catch (mediaErr) {
                console.error('Failed to get user audio media:', mediaErr);
                this.lastError = 'Microphone permission required. Please allow microphone access in browser.';
                this.notify();
                return false;
            }
        }

        const pcConfig = {
            iceServers: [
                { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
            ],
        };

        const options = {
            mediaConstraints: { audio: true, video: false },
            pcConfig: pcConfig,
            rtcOfferConstraints: {
                offerToReceiveAudio: 1,
                offerToReceiveVideo: 0,
            },
        };

        if (localMediaStream) {
            options.mediaStream = localMediaStream;
        }

        try {
            this.ua.call(targetUri, options);
            return true;
        } catch (err) {
            console.error('JsSIP call error:', err);
            this.lastError = err.message || 'Call failed to initiate';
            this.notify();
            return false;
        }
    }

    async answer() {
        if (!this.session || this.session.direction !== 'incoming') return;
        this.stopAllAudio();
        try {
            this.getAudioContext();

            let localMediaStream = null;
            if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
                try {
                    localMediaStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
                } catch (mediaErr) {
                    console.warn('Microphone error on answer:', mediaErr);
                }
            }

            const pcConfig = {
                iceServers: [
                    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
                ],
            };

            const options = {
                mediaConstraints: { audio: true, video: false },
                pcConfig: pcConfig,
                rtcOfferConstraints: {
                    offerToReceiveAudio: 1,
                    offerToReceiveVideo: 0,
                },
            };

            if (localMediaStream) {
                options.mediaStream = localMediaStream;
            }

            this.session.answer(options);
        } catch (err) {
            console.error('Answer error:', err);
            this.lastError = err.message || 'Failed to answer';
            this.notify();
        }
    }

    hangup() {
        this.stopAllAudio();
        if (this.session) {
            try {
                this.session.terminate();
            } catch (err) {
                console.error('Hangup error:', err);
            }
        } else {
            this.cleanupCall('idle');
        }
    }

    sendDTMF(tone) {
        this.playDtmfTone(tone);
        if (this.session && this.callState === 'connected') {
            try {
                this.session.sendDTMF(tone);
            } catch (err) {
                console.warn('sendDTMF error:', err);
            }
        }
    }

    toggleMute() {
        if (!this.session || this.callState !== 'connected') return;
        if (this.isMuted) {
            this.session.unmute({ audio: true });
            this.isMuted = false;
        } else {
            this.session.mute({ audio: true });
            this.isMuted = true;
        }
        this.notify();
    }

    toggleHold() {
        if (!this.session || this.callState !== 'connected') return;
        if (this.isOnHold) {
            this.session.unhold();
            this.isOnHold = false;
        } else {
            this.session.hold();
            this.isOnHold = true;
        }
        this.notify();
    }
}

// Export separate singletons so WhatsApp, Messenger, and Regular SIP never collide
export const WhatsAppSipService = new SipService('webrtc-wa-remote-audio', 'whatsapp');
export const MessengerSipService = new SipService('webrtc-messenger-remote-audio', 'messenger');
export const RegularSipService = new SipService('webrtc-regular-remote-audio', 'regular');

export { SipService };
// Default export points to WhatsAppSipService for backwards compatibility
export default WhatsAppSipService;
