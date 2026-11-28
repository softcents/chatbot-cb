import axios from 'axios';

class MessengerCallService {
    constructor() {
        this.peerConnection = null;
        this.localStream = null;
        this.remoteAudio = null;
        this.activeCall = null;
        this.listeners = new Map();
        this.pollInterval = null;
        this.ringtoneAudio = null;
        this.isMuted = false;

        this.iceServers = [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
            { urls: 'stun:stun2.l.google.com:19302' },
        ];

        // Start polling for incoming calls if in browser
        if (typeof window !== 'undefined') {
            this.initAudioElement();
            this.startPolling();
        }
    }

    initAudioElement() {
        if (!document.getElementById('messenger-remote-audio')) {
            const audio = document.createElement('audio');
            audio.id = 'messenger-remote-audio';
            audio.autoplay = true;
            audio.style.display = 'none';
            document.body.appendChild(audio);
            this.remoteAudio = audio;
        } else {
            this.remoteAudio = document.getElementById('messenger-remote-audio');
        }
    }

    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
        return () => this.off(event, callback);
    }

    off(event, callback) {
        if (!this.listeners.has(event)) return;
        const filtered = this.listeners.get(event).filter((cb) => cb !== callback);
        this.listeners.set(event, filtered);
    }

    emit(event, data) {
        const cbs = this.listeners.get(event) || [];
        cbs.forEach((cb) => {
            try {
                cb(data);
            } catch (e) {
                console.error('MessengerCallService emit error:', e);
            }
        });
    }

    startPolling() {
        if (this.pollInterval) return;

        const checkCalls = async () => {
            // Don't poll / interrupt if in active, connecting, or connected call
            if (this.activeCall && (this.activeCall.status === 'connected' || this.activeCall.status === 'connecting')) return;

            try {
                const res = await axios.get('/app/inbox/messenger/calls/active');
                const calls = res.data?.calls || [];

                if (calls.length > 0) {
                    const ringingCall = calls.find((c) => c.status === 'ringing');
                    if (ringingCall && (!this.activeCall || this.activeCall.call_id !== ringingCall.call_id)) {
                        this.activeCall = ringingCall;
                        this.playRingtone();
                        this.emit('incoming_call', ringingCall);
                        if (typeof window !== 'undefined') {
                            window.dispatchEvent(new CustomEvent('open-messenger-dialer', { detail: { number: ringingCall.psid } }));
                        }
                    }
                } else if (this.activeCall && this.activeCall.status === 'ringing') {
                    // Call was cancelled by remote caller before answer
                    this.stopRingtone();
                    const prev = this.activeCall;
                    this.activeCall = null;
                    this.emit('call_ended', { call_id: prev.call_id, reason: 'cancelled' });
                }
            } catch (err) {
                // Ignore transient network errors
            }
        };

        this.pollInterval = setInterval(checkCalls, 2500);
        checkCalls();
    }

    stopPolling() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
        }
    }

    playRingtone() {
        try {
            if (!this.ringtoneAudio) {
                // Create a pleasant web audio chime or ring oscillator
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (!AudioContext) return;
                this.audioCtx = new AudioContext();
            }

            if (this.ringtoneTimer) return;

            const playTone = () => {
                if (!this.audioCtx) return;
                try {
                    const osc = this.audioCtx.createOscillator();
                    const gain = this.audioCtx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(440, this.audioCtx.currentTime); // A4
                    osc.frequency.setValueAtTime(480, this.audioCtx.currentTime + 0.1);
                    gain.gain.setValueAtTime(0.15, this.audioCtx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 1.2);
                    osc.connect(gain);
                    gain.connect(this.audioCtx.destination);
                    osc.start();
                    osc.stop(this.audioCtx.currentTime + 1.2);
                } catch (e) {
                    // Ignore autoplay restrictions
                }
            };

            playTone();
            this.ringtoneTimer = setInterval(playTone, 2800);
        } catch (e) {
            // Ignore
        }
    }

    stopRingtone() {
        if (this.ringtoneTimer) {
            clearInterval(this.ringtoneTimer);
            this.ringtoneTimer = null;
        }
    }

    /**
     * Accept incoming Messenger call
     */
    async acceptCall(callId, pageId) {
        if (this.isAccepting) return { ok: false };
        this.isAccepting = true;

        this.stopRingtone();
        this.initAudioElement();

        if (this.activeCall) {
            this.activeCall.status = 'connecting';
        }

        try {
            this.emit('call_status', { status: 'connecting', text: 'Connecting audio...' });

            // 1. Get microphone access
            this.localStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
                video: false,
            });

            // 2. Setup RTCPeerConnection
            this.peerConnection = new RTCPeerConnection({ iceServers: this.iceServers });

            this.localStream.getTracks().forEach((track) => {
                this.peerConnection.addTrack(track, this.localStream);
            });

            this.peerConnection.ontrack = (event) => {
                if (this.remoteAudio && event.streams && event.streams[0]) {
                    this.remoteAudio.srcObject = event.streams[0];
                    this.remoteAudio.play().catch((e) => console.log('Audio autoplay prevented:', e));
                }
            };

            this.peerConnection.onconnectionstatechange = () => {
                const state = this.peerConnection?.connectionState;
                console.log('Messenger WebRTC State:', state);
                if (state === 'connected') {
                    if (this.activeCall) this.activeCall.status = 'connected';
                    this.emit('call_connected', this.activeCall);
                } else if (state === 'failed') {
                    console.warn('WebRTC connection failed');
                    this.hangup();
                }
            };

            // 3. Create WebRTC offer
            const offer = await this.peerConnection.createOffer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: false,
            });
            await this.peerConnection.setLocalDescription(offer);

            // Wait for ICE candidates or short debounce
            await this.waitForIceGathering(this.peerConnection);

            const finalOfferSdp = this.peerConnection.localDescription.sdp;

            // 4. Send offer to backend Meta Graph API
            const response = await axios.post('/app/inbox/messenger/calls/accept', {
                call_id: callId,
                page_id: pageId,
                sdp: finalOfferSdp,
            });

            const data = response.data;
            if (!data.ok || !data.sdp_answer) {
                throw new Error(data.error || 'No SDP answer from Meta');
            }

            // 5. Apply Meta's SDP answer
            await this.peerConnection.setRemoteDescription(
                new RTCSessionDescription({
                    type: 'answer',
                    sdp: data.sdp_answer,
                })
            );

            // 6. Handle renegotiation if required by Meta (non-fatal)
            if (data.sdp_renegotiation?.sdp) {
                try {
                    await this.peerConnection.setRemoteDescription(
                        new RTCSessionDescription({
                            type: 'offer',
                            sdp: data.sdp_renegotiation.sdp,
                        })
                    );
                    const answer = await this.peerConnection.createAnswer();
                    await this.peerConnection.setLocalDescription(answer);
                } catch (renegErr) {
                    console.warn('SDP renegotiation warning (non-fatal):', renegErr);
                }
            }

            if (this.activeCall) {
                this.activeCall.status = 'connected';
                this.activeCall.connected_at = new Date().toISOString();
            }

            this.emit('call_connected', this.activeCall);
            return { ok: true };
        } catch (err) {
            console.error('Accept call failed:', err);
            this.emit('call_error', { message: err.message || 'Failed to connect call' });
            return { ok: false, error: err.message };
        } finally {
            this.isAccepting = false;
        }
    }

    /**
     * Initiate outbound call to a Facebook Messenger user (PSID)
     */
    async initiateCall(pageId, psid, contactInfo = {}) {
        this.stopRingtone();
        this.initAudioElement();

        try {
            this.activeCall = {
                call_id: 'out_' + Date.now(),
                page_id: pageId,
                psid: psid,
                caller_name: contactInfo.name || 'Messenger Contact',
                caller_avatar: contactInfo.avatar || null,
                direction: 'outbound',
                status: 'calling',
            };

            this.emit('outbound_initiated', this.activeCall);

            // 1. Get microphone
            this.localStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
                video: false,
            });

            // 2. Setup RTCPeerConnection
            this.peerConnection = new RTCPeerConnection({ iceServers: this.iceServers });

            this.localStream.getTracks().forEach((track) => {
                this.peerConnection.addTrack(track, this.localStream);
            });

            this.peerConnection.ontrack = (event) => {
                if (this.remoteAudio && event.streams && event.streams[0]) {
                    this.remoteAudio.srcObject = event.streams[0];
                    this.remoteAudio.play().catch((e) => console.log('Audio autoplay prevented:', e));
                }
            };

            this.peerConnection.onconnectionstatechange = () => {
                const state = this.peerConnection.connectionState;
                console.log('Messenger Outbound WebRTC State:', state);
                if (state === 'connected') {
                    if (this.activeCall) this.activeCall.status = 'connected';
                    this.emit('call_connected', this.activeCall);
                } else if (state === 'disconnected' || state === 'failed' || state === 'closed') {
                    this.hangup();
                }
            };

            // 3. Create WebRTC offer
            const offer = await this.peerConnection.createOffer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: false,
            });
            await this.peerConnection.setLocalDescription(offer);

            await this.waitForIceGathering(this.peerConnection);

            const finalOfferSdp = this.peerConnection.localDescription.sdp;

            // 4. Send to backend
            const response = await axios.post('/app/inbox/messenger/calls/initiate', {
                page_id: pageId,
                psid: psid,
                sdp: finalOfferSdp,
            });

            const data = response.data;
            if (!data.ok || !data.sdp_answer) {
                throw new Error(data.error || 'Outbound call failed');
            }

            if (data.call_id) {
                this.activeCall.call_id = data.call_id;
            }

            // 5. Apply SDP answer
            await this.peerConnection.setRemoteDescription(
                new RTCSessionDescription({
                    type: 'answer',
                    sdp: data.sdp_answer,
                })
            );

            this.activeCall.status = 'ringing';
            this.emit('call_status', { status: 'ringing', text: 'Ringing customer...' });

            return { ok: true, call_id: this.activeCall.call_id };
        } catch (err) {
            console.error('Initiate call failed:', err);
            this.hangup();
            this.emit('call_error', { message: err.message || 'Failed to start outbound call' });
            return { ok: false, error: err.message };
        }
    }

    /**
     * Reject incoming call
     */
    async rejectCall(callId, pageId) {
        this.stopRingtone();
        const call = this.activeCall;
        this.activeCall = null;

        try {
            await axios.post('/app/inbox/messenger/calls/reject', {
                call_id: callId || call?.call_id,
                page_id: pageId || call?.page_id,
            });
        } catch (e) {
            // Ignore
        }

        this.emit('call_ended', { call_id: callId, reason: 'rejected' });
    }

    /**
     * Terminate active call
     */
    async hangup() {
        this.stopRingtone();

        const call = this.activeCall;
        this.activeCall = null;

        // Stop local microphone tracks
        if (this.localStream) {
            this.localStream.getTracks().forEach((track) => track.stop());
            this.localStream = null;
        }

        // Close peer connection
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }

        if (this.remoteAudio) {
            this.remoteAudio.srcObject = null;
        }

        // Notify backend to terminate on Meta
        if (call?.call_id && call?.page_id) {
            try {
                await axios.post('/app/inbox/messenger/calls/terminate', {
                    call_id: call.call_id,
                    page_id: call.page_id,
                });
            } catch (e) {
                // Ignore
            }
        }

        this.emit('call_ended', { call_id: call?.call_id, reason: 'hangup' });
    }

    toggleMute() {
        if (!this.localStream) return false;
        this.isMuted = !this.isMuted;
        this.localStream.getAudioTracks().forEach((track) => {
            track.enabled = !this.isMuted;
        });
        this.emit('mute_changed', this.isMuted);
        return this.isMuted;
    }

    waitForIceGathering(pc, timeoutMs = 1200) {
        return new Promise((resolve) => {
            if (pc.iceGatheringState === 'complete') {
                return resolve();
            }

            const checkState = () => {
                if (pc.iceGatheringState === 'complete') {
                    pc.removeEventListener('icegatheringstatechange', checkState);
                    resolve();
                }
            };

            pc.addEventListener('icegatheringstatechange', checkState);
            setTimeout(() => {
                pc.removeEventListener('icegatheringstatechange', checkState);
                resolve();
            }, timeoutMs);
        });
    }
}

export const MessengerCaller = new MessengerCallService();
export default MessengerCaller;
