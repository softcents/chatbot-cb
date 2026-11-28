import React, { useState, useEffect, useRef } from 'react';
import {
    Phone, PhoneCall, PhoneOff, Mic, MicOff, Volume2, VolumeX,
    Delete, X, Settings, RotateCcw, User, ExternalLink, ShieldCheck,
    Hash, Radio, Clock, PhoneIncoming, PhoneOutgoing, PhoneMissed, MessageCircle
} from 'lucide-react';
import axios from 'axios';
import { MessengerSipService } from '@/Services/SipService';
import { MessengerCaller } from '@/Services/MessengerCallService';

const DIALPAD_KEYS = [
    { key: '1', sub: '' },
    { key: '2', sub: 'ABC' },
    { key: '3', sub: 'DEF' },
    { key: '4', sub: 'GHI' },
    { key: '5', sub: 'JKL' },
    { key: '6', sub: 'MNO' },
    { key: '7', sub: 'PQRS' },
    { key: '8', sub: 'TUV' },
    { key: '9', sub: 'WXYZ' },
    { key: '*', sub: '' },
    { key: '0', sub: '+' },
    { key: '#', sub: '' },
];

export default function MessengerDialerModal({
    isOpen = false,
    onClose,
    initialNumber = '',
    contactName = '',
}) {
    const [number, setNumber] = useState(initialNumber || '');
    const [accounts, setAccounts] = useState([]);
    const [selectedAccountId, setSelectedAccountId] = useState(null);
    const [showKeypadInCall, setShowKeypadInCall] = useState(false);
    const [recentCalls, setRecentCalls] = useState(() => {
        try {
            const cached = localStorage.getItem('messenger_call_history');
            return cached ? JSON.parse(cached) : [];
        } catch (e) {
            return [];
        }
    });
    const [activeTab, setActiveTab] = useState('keypad'); // 'keypad' | 'history'
    const [sipState, setSipState] = useState(MessengerSipService.getState());
    const [metaCall, setMetaCall] = useState(null);
    const [metaCallState, setMetaCallState] = useState('idle'); // 'idle' | 'incoming' | 'calling' | 'connected'
    const [metaDuration, setMetaDuration] = useState(0);
    const [metaMuted, setMetaMuted] = useState(false);

    // Fetch call history from backend
    const fetchCallHistory = async () => {
        try {
            const res = await axios.get('/app/inbox/sip/call-history', {
                params: { channel: 'messenger', limit: 40 }
            });
            if (res.data?.ok && Array.isArray(res.data.calls)) {
                setRecentCalls(res.data.calls);
                try {
                    localStorage.setItem('messenger_call_history', JSON.stringify(res.data.calls));
                } catch (e) {}
            }
        } catch (err) {
            console.warn('Failed to fetch Messenger call history:', err);
        }
    };

    useEffect(() => {
        if (isOpen) {
            fetchCallHistory();
        }
    }, [isOpen]);

    // Subscribe to MessengerSipService state changes
    useEffect(() => {
        const unsubscribe = MessengerSipService.subscribe((state) => {
            setSipState(state);
        });
        return unsubscribe;
    }, []);

    // Subscribe to MessengerCaller (Meta WebRTC Calling API)
    useEffect(() => {
        const unsubIncoming = MessengerCaller.on('incoming_call', (call) => {
            setMetaCall(call);
            setMetaCallState('incoming');
        });

        const unsubConnected = MessengerCaller.on('call_connected', (call) => {
            setMetaCall(prev => ({ ...prev, ...(call || {}) }));
            setMetaCallState('connected');
        });

        const unsubOutbound = MessengerCaller.on('outbound_initiated', (call) => {
            setMetaCall(call);
            setMetaCallState('calling');
        });

        const unsubEnded = MessengerCaller.on('call_ended', () => {
            setMetaCall(null);
            setMetaCallState('idle');
            setMetaDuration(0);
            setMetaMuted(false);
            setTimeout(fetchCallHistory, 1200);
        });

        const unsubMute = MessengerCaller.on('mute_changed', (muted) => {
            setMetaMuted(muted);
        });

        return () => {
            unsubIncoming();
            unsubConnected();
            unsubOutbound();
            unsubEnded();
            unsubMute();
        };
    }, []);

    // Meta call duration counter
    useEffect(() => {
        let timer = null;
        if (metaCallState === 'connected') {
            timer = setInterval(() => {
                setMetaDuration(prev => prev + 1);
            }, 1000);
        } else {
            setMetaDuration(0);
        }
        return () => {
            if (timer) clearInterval(timer);
        };
    }, [metaCallState]);

    useEffect(() => {
        if (initialNumber) {
            setNumber(initialNumber);
        }
    }, [initialNumber]);

    const isMessengerAccount = (a) => {
        if (!a) return false;
        if (a.dialer_type === 'messenger') return true;
        if (a.dialer_type === 'whatsapp' || a.dialer_type === 'regular') return false;
        const name = (a.display_name || '').toLowerCase();
        const server = (a.sip_server || '').toLowerCase();
        return name.includes('messenger') || name.includes('facebook') || server.includes('page') || String(a.extension).startsWith('60');
    };

    // Auto load and connect Messenger SIP account in background
    useEffect(() => {
        const fetchAccounts = () => {
            const url = typeof route === 'function' ? route('client.inbox.sip.accounts') : '/app/inbox/sip/accounts';
            axios.get(url)
                .then(res => {
                    const data = res.data ?? [];
                    const msgAccounts = data.filter(isMessengerAccount);
                    setAccounts(msgAccounts.length > 0 ? msgAccounts : data);
                    const target = msgAccounts[0] || data[0];
                    if (target) {
                        setSelectedAccountId(target.id);
                        MessengerSipService.connect(target);
                    }
                })
                .catch(() => {});
        };

        if (accounts.length === 0) {
            fetchAccounts();
        } else {
            const currentAcc = accounts.find(a => a.id === selectedAccountId) || accounts[0];
            if (currentAcc && sipState.regStatus !== 'registered' && sipState.regStatus !== 'connecting') {
                MessengerSipService.connect(currentAcc);
            }
        }
    }, [accounts]);

    const handleAccountChange = (id) => {
        setSelectedAccountId(id);
        const acc = accounts.find(a => a.id === id);
        if (acc) {
            MessengerSipService.connect(acc);
        }
    };

    const zeroTimerRef = useRef(null);
    const isLongPressRef = useRef(false);

    const handlePressZeroStart = () => {
        isLongPressRef.current = false;
        zeroTimerRef.current = setTimeout(() => {
            isLongPressRef.current = true;
            handleKeyPress('+');
            try {
                if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(40);
            } catch (err) {}
        }, 400);
    };

    const handlePressZeroEnd = () => {
        if (zeroTimerRef.current) {
            clearTimeout(zeroTimerRef.current);
            zeroTimerRef.current = null;
        }
        if (!isLongPressRef.current) {
            handleKeyPress('0');
        }
        isLongPressRef.current = false;
    };

    const handlePressZeroCancel = () => {
        if (zeroTimerRef.current) {
            clearTimeout(zeroTimerRef.current);
            zeroTimerRef.current = null;
        }
        isLongPressRef.current = false;
    };

    const handleKeyPress = (val) => {
        if (val !== '+') {
            MessengerSipService.sendDTMF(val);
        }
        setNumber(prev => prev + val);
    };

    const handleBackspace = () => {
        setNumber(prev => prev.slice(0, -1));
    };

    const activeAccount = accounts.find(a => a.id === selectedAccountId) || accounts[0] || sipState.activeAccount;
    const activePageId = activeAccount?.meta_json?.linked_page_id || activeAccount?.meta_json?.page_id || '369315759606024';

    const effectiveCallState = metaCallState !== 'idle' ? metaCallState : sipState.callState;
    const effectiveCallerName = metaCall?.caller_name || sipState.remoteCaller || number;
    const effectiveCallerAvatar = metaCall?.caller_avatar || null;
    const effectiveDuration = metaCallState === 'connected' ? metaDuration : sipState.callDuration;
    const effectiveMuted = metaCallState !== 'idle' ? metaMuted : sipState.isMuted;

    const startCall = async () => {
        if (!number.trim()) return;
        const target = number.trim();

        // If target looks like a Facebook PSID (15+ digits) and we have a page ID:
        if (target.length >= 15 && activePageId) {
            try {
                const res = await MessengerCaller.initiateCall(activePageId, target, { name: contactName || ('Messenger Contact ' + target.slice(-4)) });
                if (res.ok) {
                    axios.post('/app/inbox/sip/call-history', {
                        channel: 'messenger',
                        direction: 'outbound',
                        number: target,
                        caller_name: contactName || 'Messenger Outbound',
                        status: 'completed',
                        duration: 0,
                    }).catch(() => {});
                    setRecentCalls(prev => [
                        {
                            number: target,
                            channel: 'messenger',
                            direction: 'outbound',
                            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                            status: 'outgoing'
                        },
                        ...prev.slice(0, 29)
                    ]);
                    return;
                }
            } catch (err) {
                console.log('Messenger WebRTC initiate fallback to SIP:', err);
            }
        }

        const success = await MessengerSipService.call(target);
        if (success) {
            axios.post('/app/inbox/sip/call-history', {
                channel: 'messenger',
                direction: 'outbound',
                number: target,
                caller_name: 'SIP Outbound',
                status: 'completed',
                duration: 0,
            }).catch(() => {});
            setRecentCalls(prev => [
                {
                    number: target,
                    channel: 'messenger',
                    direction: 'outbound',
                    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    status: 'outgoing'
                },
                ...prev.slice(0, 29)
            ]);
        }
    };

    const endCall = () => {
        if (metaCallState !== 'idle') {
            MessengerCaller.hangup();
        } else {
            MessengerSipService.hangup();
        }
        setShowKeypadInCall(false);
    };

    const [isAnswering, setIsAnswering] = useState(false);

    const answerCall = async () => {
        if (isAnswering) return;
        setIsAnswering(true);
        try {
            if (metaCallState === 'incoming' && metaCall) {
                setMetaCallState('calling');
                await MessengerCaller.acceptCall(metaCall.call_id, metaCall.page_id);
            } else {
                MessengerSipService.answer();
            }
        } finally {
            setIsAnswering(false);
        }
    };

    const declineCall = () => {
        if (metaCallState === 'incoming' && metaCall) {
            MessengerCaller.rejectCall(metaCall.call_id, metaCall.page_id);
        } else {
            MessengerSipService.hangup();
        }
    };

    const toggleMute = () => {
        if (metaCallState !== 'idle') {
            MessengerCaller.toggleMute();
        } else {
            MessengerSipService.toggleMute();
        }
    };

    const formatDuration = (sec) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    };

    // Show modal if user opened it or if an incoming/active call is present
    const shouldDisplay = isOpen || effectiveCallState === 'incoming' || effectiveCallState === 'calling' || effectiveCallState === 'connected';

    if (!shouldDisplay) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="relative w-full max-w-[370px] bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col">
                
                {/* Header: Messenger SIP Line */}
                <div className="p-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-600 text-white flex items-center justify-between shadow-md">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-2xl bg-white/20 backdrop-blur-xs shadow-inner">
                            <MessageCircle className="h-5 w-5 text-white" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="font-bold text-sm tracking-tight">Messenger SIP Phone</h3>
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/20 text-white border border-white/30">
                                    Facebook Voice
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-blue-100">
                                <span className={`h-2 w-2 rounded-full ${
                                    sipState.regStatus === 'registered' ? 'bg-emerald-300 animate-pulse' :
                                    sipState.regStatus === 'connecting' ? 'bg-amber-300 animate-ping' : 'bg-rose-300'
                                }`} />
                                <span className="capitalize font-mono text-[11px]">
                                    {sipState.regStatus === 'registered' ? `Line Ready (Ext ${activeAccount?.extension || '601'})` :
                                     sipState.regStatus === 'connecting' ? 'Connecting...' : 'Disconnected'}
                                </span>
                                {activeAccount?.caller_id && (
                                    <span className="text-[10px] bg-black/20 px-1.5 py-0.2 rounded font-mono">
                                        +{activeAccount.caller_id}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-1">
                        {typeof route === 'function' && (
                            <a
                                href={route('client.inbox.setup') + '#sip'}
                                title="SIP Settings"
                                className="p-1.5 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition"
                            >
                                <Settings className="h-4 w-4" />
                            </a>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-1.5 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                {/* Account Selector if multiple Messenger lines exist */}
                {accounts.length > 1 && effectiveCallState === 'idle' && (
                    <div className="px-4 py-2 bg-neutral-50 dark:bg-neutral-800/50 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs">
                        <span className="text-neutral-500 font-medium">Messenger Line:</span>
                        <select
                            value={selectedAccountId || ''}
                            onChange={(e) => handleAccountChange(Number(e.target.value))}
                            className="bg-transparent font-bold text-neutral-800 dark:text-neutral-200 border-none p-0 focus:ring-0 cursor-pointer text-xs"
                        >
                            {accounts.map(acc => (
                                <option key={acc.id} value={acc.id} className="dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100">
                                    {acc.display_name} (Ext {acc.extension})
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {/* BODY CONTENT */}
                <div className="p-5 flex flex-col justify-between min-h-[380px]">
                    
                    {/* STATE: INCOMING CALL */}
                    {effectiveCallState === 'incoming' && (
                        <div className="py-6 flex flex-col items-center justify-center space-y-6 animate-pulse">
                            <div className="relative">
                                {effectiveCallerAvatar ? (
                                    <img
                                        src={effectiveCallerAvatar}
                                        alt={effectiveCallerName}
                                        className="h-20 w-20 rounded-full object-cover shadow-xl border-4 border-blue-500/40"
                                    />
                                ) : (
                                    <div className="h-20 w-20 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center text-blue-600 dark:text-blue-400">
                                        <PhoneIncoming className="h-10 w-10 animate-bounce" />
                                    </div>
                                )}
                            </div>

                            <div className="text-center space-y-1">
                                <span className="inline-block px-3 py-1 bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 text-xs font-bold rounded-full uppercase tracking-wider">
                                    Incoming Messenger Call
                                </span>
                                <h4 className="text-2xl font-black text-neutral-900 dark:text-white font-mono tracking-tight pt-1">
                                    {effectiveCallerName || 'Facebook Caller'}
                                </h4>
                                <p className="text-xs text-neutral-500">
                                    {metaCall?.page_name ? `Via ${metaCall.page_name}` : `Routing to Ext ${activeAccount?.extension || '601'}`}
                                </p>
                            </div>

                            <div className="flex items-center gap-6 pt-4 w-full justify-center">
                                <button
                                    type="button"
                                    onClick={declineCall}
                                    className="h-14 w-14 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-lg hover:shadow-rose-500/30 transition transform hover:scale-105 active:scale-95 cursor-pointer"
                                    title="Decline Call"
                                >
                                    <PhoneOff className="h-6 w-6" />
                                </button>
                                <button
                                    type="button"
                                    onClick={answerCall}
                                    className="h-16 w-16 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-xl hover:shadow-blue-500/40 transition transform hover:scale-110 active:scale-95 cursor-pointer ring-4 ring-blue-400/30"
                                    title="Answer Messenger Call"
                                >
                                    <PhoneCall className="h-8 w-8" />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STATE: CALLING OR CONNECTED */}
                    {(effectiveCallState === 'calling' || effectiveCallState === 'connected') && (
                        <div className="py-6 flex flex-col items-center justify-center space-y-6">
                            <div className="relative">
                                {effectiveCallerAvatar ? (
                                    <img
                                        src={effectiveCallerAvatar}
                                        alt={effectiveCallerName}
                                        className="h-20 w-20 rounded-full object-cover shadow-xl border-4 border-blue-500/40"
                                    />
                                ) : (
                                    <div className={`h-20 w-20 rounded-full flex items-center justify-center text-white shadow-xl transition-all ${
                                        effectiveCallState === 'connected'
                                            ? 'bg-gradient-to-tr from-blue-600 to-sky-500'
                                            : 'bg-gradient-to-tr from-amber-500 to-yellow-600 animate-pulse'
                                    }`}>
                                        <User className="h-10 w-10 text-white" />
                                    </div>
                                )}
                            </div>

                            <div className="text-center space-y-1">
                                <h4 className="text-2xl font-black text-neutral-900 dark:text-white font-mono tracking-tight">
                                    {effectiveCallerName}
                                </h4>
                                <div className="flex items-center justify-center gap-2">
                                    <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                        {effectiveCallState === 'connected' ? 'Connected (Messenger Voice)' : 'Messenger Ringing...'}
                                    </span>
                                    {effectiveCallState === 'connected' && (
                                        <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 font-mono text-xs font-bold">
                                            {formatDuration(effectiveDuration)}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* In-Call Controls */}
                            <div className="grid grid-cols-3 gap-3 w-full max-w-[260px] pt-2">
                                <button
                                    type="button"
                                    onClick={toggleMute}
                                    className={`p-3 rounded-2xl flex flex-col items-center gap-1 transition ${
                                        effectiveMuted
                                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                            : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-neutral-200'
                                    }`}
                                >
                                    {effectiveMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                                    <span className="text-[10px] font-medium">{effectiveMuted ? 'Unmute' : 'Mute'}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowKeypadInCall(!showKeypadInCall)}
                                    className={`p-3 rounded-2xl flex flex-col items-center gap-1 transition ${
                                        showKeypadInCall
                                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                                            : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-neutral-200'
                                    }`}
                                >
                                    <Hash className="h-5 w-5" />
                                    <span className="text-[10px] font-medium">Keypad</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={endCall}
                                    className="p-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white flex flex-col items-center gap-1 shadow-md hover:shadow-rose-500/30 transition transform active:scale-95 cursor-pointer"
                                >
                                    <PhoneOff className="h-5 w-5" />
                                    <span className="text-[10px] font-medium">End</span>
                                </button>
                            </div>

                            {/* Optional In-Call DTMF Pad */}
                            {showKeypadInCall && (
                                <div className="grid grid-cols-3 gap-2 w-full max-w-[220px] pt-2 animate-in fade-in duration-100">
                                    {DIALPAD_KEYS.map((k) => (
                                        <button
                                            key={k.key}
                                            type="button"
                                            onClick={() => handleKeyPress(k.key)}
                                            className="h-10 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 font-bold text-sm text-neutral-800 dark:text-white transition active:scale-95"
                                        >
                                            {k.key}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* STATE: IDLE DIALPAD */}
                    {effectiveCallState === 'idle' && (
                        <>
                            {/* Tabs: Keypad | History */}
                            <div className="flex rounded-xl bg-neutral-100 dark:bg-neutral-800 p-1 mb-3">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('keypad')}
                                    className={`flex-1 py-1 text-xs font-semibold rounded-lg transition ${
                                        activeTab === 'keypad'
                                            ? 'bg-white dark:bg-neutral-700 text-blue-600 dark:text-blue-400 shadow-xs'
                                            : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                                    }`}
                                >
                                    Dialpad
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setActiveTab('history'); fetchCallHistory(); }}
                                    className={`flex-1 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                                        activeTab === 'history'
                                            ? 'bg-white dark:bg-neutral-700 text-blue-600 dark:text-blue-400 shadow-xs'
                                            : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                                    }`}
                                >
                                    Call History ({recentCalls.length})
                                </button>
                            </div>

                            {activeTab === 'keypad' && (
                                <>
                                    {/* Number Input Bar */}
                                    <div className="relative mb-3 flex items-center gap-2 border-b-2 border-neutral-200 dark:border-neutral-700 pb-1">
                                        <button
                                            type="button"
                                            onClick={() => setNumber(prev => (prev.startsWith('+') ? prev.slice(1) : '+' + prev))}
                                            className="h-9 w-9 rounded-xl bg-neutral-100 hover:bg-blue-100 dark:bg-neutral-800 dark:hover:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold font-mono text-lg transition flex items-center justify-center shrink-0 cursor-pointer shadow-xs active:scale-95"
                                            title="Add or remove '+' country code"
                                        >
                                            +
                                        </button>
                                        <div className="relative flex-1">
                                            <input
                                                type="text"
                                                value={number}
                                                onChange={(e) => setNumber(e.target.value)}
                                                placeholder="Enter phone or contact..."
                                                className="w-full text-center text-xl font-bold font-mono tracking-wider bg-transparent border-none text-neutral-900 dark:text-white focus:outline-none focus:ring-0 p-0"
                                            />
                                            {number && (
                                                <button
                                                    type="button"
                                                    onClick={handleBackspace}
                                                    className="absolute right-0 p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition"
                                                >
                                                    <Delete className="h-5 w-5" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {number && number.length >= 15 && (
                                        <div className="flex items-center justify-center gap-1.5 pb-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                                            <MessageCircle className="h-3.5 w-3.5" />
                                            <span>Facebook User {contactName ? `(${contactName})` : `(PSID: ...${number.slice(-4)})`}</span>
                                        </div>
                                    )}

                                    {/* Dialpad Matrix */}
                                    <div className="grid grid-cols-3 gap-2.5 mb-3">
                                        {DIALPAD_KEYS.map((k) => {
                                            if (k.key === '0') {
                                                return (
                                                    <button
                                                        key={k.key}
                                                        type="button"
                                                        onMouseDown={handlePressZeroStart}
                                                        onMouseUp={handlePressZeroEnd}
                                                        onMouseLeave={handlePressZeroCancel}
                                                        onTouchStart={handlePressZeroStart}
                                                        onTouchEnd={(e) => { e.preventDefault(); handlePressZeroEnd(); }}
                                                        onTouchCancel={handlePressZeroCancel}
                                                        onClick={(e) => e.preventDefault()}
                                                        className="h-12 rounded-2xl bg-neutral-50 hover:bg-neutral-100 dark:bg-neutral-800/80 dark:hover:bg-neutral-700 flex flex-col items-center justify-center transition active:scale-95 border border-neutral-100 dark:border-neutral-800 group cursor-pointer select-none"
                                                        title="Press for 0, hold for +"
                                                    >
                                                        <span className="text-lg font-black text-neutral-800 dark:text-white font-mono group-hover:text-blue-600 dark:group-hover:text-blue-400 transition leading-none">
                                                            0
                                                        </span>
                                                        <span
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                e.preventDefault();
                                                                handleKeyPress('+');
                                                            }}
                                                            className="text-[10px] font-bold text-blue-600 dark:text-blue-400 leading-none mt-0.5 px-2 py-0.5 rounded hover:bg-blue-100 dark:hover:bg-blue-900/60 transition cursor-pointer"
                                                            title="Tap here or hold 0 for +"
                                                        >
                                                            +
                                                        </span>
                                                    </button>
                                                );
                                            }
                                            return (
                                                <button
                                                    key={k.key}
                                                    type="button"
                                                    onClick={() => handleKeyPress(k.key)}
                                                    className="h-12 rounded-2xl bg-neutral-50 hover:bg-neutral-100 dark:bg-neutral-800/80 dark:hover:bg-neutral-700 flex flex-col items-center justify-center transition active:scale-95 border border-neutral-100 dark:border-neutral-800 group cursor-pointer select-none"
                                                >
                                                    <span className="text-lg font-black text-neutral-800 dark:text-white font-mono group-hover:text-blue-600 dark:group-hover:text-blue-400 transition leading-none">
                                                        {k.key}
                                                    </span>
                                                    {k.sub && (
                                                        <span className="text-[9px] font-semibold text-neutral-400 uppercase tracking-widest leading-none mt-0.5">
                                                            {k.sub}
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </>
                            )}

                            {activeTab === 'history' && (
                                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1 mb-3">
                                    {recentCalls.length === 0 ? (
                                        <div className="text-center py-8 text-neutral-400 text-xs">
                                            <Clock className="h-6 w-6 mx-auto mb-1 opacity-40" />
                                            No recent Messenger calls
                                        </div>
                                    ) : (
                                        recentCalls.map((c, i) => {
                                            const isMissed = c.status === 'missed' || (!c.duration && c.direction === 'inbound');
                                            const isOutbound = c.direction === 'outbound' || c.status === 'outgoing';
                                            const callNumber = c.number || c.caller_number || c.recipient_number || 'Unknown';
                                            const displayName = c.contact_name || (c.caller_name && !['Unknown Caller', 'Facebook Page', 'Messenger Outbound', 'SIP Outbound'].includes(c.caller_name)
                                                ? c.caller_name
                                                : (callNumber.length >= 15 ? `Messenger ${callNumber.slice(-4)}` : callNumber));

                                            return (
                                                <div
                                                    key={c.id || i}
                                                    className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-100 dark:border-neutral-800 text-xs hover:border-blue-200 dark:hover:border-blue-900 transition"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div className={`p-2 rounded-lg shrink-0 ${
                                                            isMissed ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600' :
                                                            isOutbound ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600' :
                                                            'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600'
                                                        }`}>
                                                            {isMissed ? <PhoneMissed className="h-4 w-4" /> :
                                                             isOutbound ? <PhoneOutgoing className="h-4 w-4" /> :
                                                             <PhoneIncoming className="h-4 w-4" />}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="font-semibold text-neutral-800 dark:text-neutral-100 truncate flex items-center gap-1.5">
                                                                <span className="truncate">{displayName}</span>
                                                                {c.duration > 0 && (
                                                                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300">
                                                                        {c.duration_formatted || `${c.duration}s`}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="text-[10px] text-neutral-400 flex items-center gap-1.5 truncate">
                                                                <span className="font-mono">{callNumber}</span>
                                                                <span>•</span>
                                                                <span>{c.time || c.started_at?.slice(0, 10)}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        title="Redial"
                                                        onClick={() => {
                                                            setNumber(callNumber);
                                                            setActiveTab('keypad');
                                                        }}
                                                        className="p-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition shrink-0 ml-2 cursor-pointer"
                                                    >
                                                        <Phone className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            )}

                            {/* Call Button */}
                            <div className="flex items-center justify-center pt-1">
                                <button
                                    type="button"
                                    onClick={startCall}
                                    disabled={!number.trim() || sipState.regStatus !== 'registered'}
                                    className={`w-full py-3.5 rounded-2xl flex items-center justify-center gap-2 font-bold text-white shadow-xl transition transform active:scale-98 cursor-pointer ${
                                        !number.trim() || sipState.regStatus !== 'registered'
                                            ? 'bg-neutral-400 dark:bg-neutral-700 cursor-not-allowed opacity-60'
                                            : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/30'
                                    }`}
                                >
                                    <Phone className="h-5 w-5" />
                                    <span>
                                        {sipState.regStatus !== 'registered' ? 'Connecting Messenger Line...' : 'Start Messenger Call'}
                                    </span>
                                </button>
                            </div>
                        </>
                    )}

                    {/* Footer Status or Error */}
                    {sipState.lastError && (
                        <div className="mt-3 p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-[11px] text-center font-medium">
                            {sipState.lastError}
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}
