import React, { useState, useEffect, useRef } from 'react';
import {
    Phone, PhoneCall, PhoneOff, Mic, MicOff, Volume2, VolumeX,
    Delete, X, Settings, RotateCcw, User, ExternalLink, ShieldCheck,
    Hash, Radio, Clock, PhoneIncoming, PhoneOutgoing, PhoneMissed
} from 'lucide-react';
import axios from 'axios';
import { RegularSipService } from '@/Services/SipService';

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

export default function RegularSipDialerModal({
    isOpen = false,
    onClose,
    initialNumber = '',
}) {
    const [number, setNumber] = useState(initialNumber || '');
    const [accounts, setAccounts] = useState([]);
    const [selectedAccountId, setSelectedAccountId] = useState(null);
    const [showKeypadInCall, setShowKeypadInCall] = useState(false);
    const [recentCalls, setRecentCalls] = useState(() => {
        try {
            const cached = localStorage.getItem('regular_sip_call_history');
            return cached ? JSON.parse(cached) : [];
        } catch (e) {
            return [];
        }
    });
    const [activeTab, setActiveTab] = useState('keypad'); // 'keypad' | 'history'
    const [sipState, setSipState] = useState(RegularSipService.getState());

    // Fetch call history from backend
    const fetchCallHistory = async () => {
        try {
            const res = await axios.get('/app/inbox/sip/call-history', {
                params: { channel: 'sip', limit: 40 }
            });
            if (res.data?.ok && Array.isArray(res.data.calls)) {
                setRecentCalls(res.data.calls);
                try {
                    localStorage.setItem('regular_sip_call_history', JSON.stringify(res.data.calls));
                } catch (e) {}
            }
        } catch (err) {}
    };

    const fetchAccounts = () => {
        const url = typeof route === 'function' ? route('client.inbox.sip.accounts') : '/app/inbox/sip/accounts';
        axios.get(url)
            .then(res => {
                const data = res.data ?? [];
                const regAccounts = data.filter(isRegularAccount);
                setAccounts(regAccounts);
                const target = regAccounts.find(a => a.id === selectedAccountId) || regAccounts[0];
                if (target) {
                    setSelectedAccountId(target.id);
                    if (sipState.regStatus !== 'registered' && sipState.regStatus !== 'connecting') {
                        RegularSipService.connect(target);
                    }
                }
            })
            .catch(() => {});
    };

    useEffect(() => {
        if (isOpen) {
            fetchCallHistory();
            fetchAccounts();
        }
    }, [isOpen]);

    useEffect(() => {
        if (activeTab === 'history') {
            fetchCallHistory();
        }
    }, [activeTab]);

    // Subscribe to RegularSipService state changes
    useEffect(() => {
        const unsubscribe = RegularSipService.subscribe((state) => {
            setSipState(state);
            if (state.callStatus === 'terminated' || state.callStatus === 'ended') {
                setTimeout(fetchCallHistory, 1500);
            }
        });
        return unsubscribe;
    }, []);

    useEffect(() => {
        if (initialNumber) {
            setNumber(initialNumber);
        }
    }, [initialNumber]);

    const isRegularAccount = (a) => {
        if (!a) return false;
        if (a.dialer_type === 'regular') return true;
        if (a.dialer_type === 'whatsapp' || a.dialer_type === 'messenger') return false;
        const name = (a.display_name || '').toLowerCase();
        const server = (a.sip_server || '').toLowerCase();
        return !name.includes('whatsapp') && !name.includes('messenger') && !server.includes('page') && String(a.extension) !== '501' && !String(a.extension).startsWith('60');
    };

    // Auto load and connect Regular SIP account on initial mount or account switch
    useEffect(() => {
        if (accounts.length === 0) {
            fetchAccounts();
        } else {
            const currentAcc = accounts.find(a => a.id === selectedAccountId) || accounts[0];
            if (currentAcc && sipState.regStatus !== 'registered' && sipState.regStatus !== 'connecting') {
                RegularSipService.connect(currentAcc);
            }
        }
    }, [accounts]);

    const handleAccountChange = (id) => {
        setSelectedAccountId(id);
        const acc = accounts.find(a => a.id === id);
        if (acc) {
            RegularSipService.connect(acc);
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
            RegularSipService.sendDTMF(val);
        }
        setNumber(prev => prev + val);
    };

    const handleBackspace = () => {
        setNumber(prev => prev.slice(0, -1));
    };

    const startCall = async () => {
        if (!number.trim()) return;
        const target = number.trim();
        const success = await RegularSipService.call(target);
        if (success) {
            axios.post('/app/inbox/sip/call-history', {
                channel: 'sip',
                direction: 'outbound',
                number: target,
                caller_name: 'SIP Outbound',
                status: 'completed',
                duration: 0,
            }).catch(() => {});
            setRecentCalls(prev => [
                {
                    number: target,
                    direction: 'outbound',
                    channel: 'sip',
                    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    status: 'completed'
                },
                ...prev.slice(0, 29)
            ]);
        }
    };

    const endCall = () => {
        RegularSipService.hangup();
        setShowKeypadInCall(false);
    };

    const answerCall = () => {
        RegularSipService.answer();
    };

    const declineCall = () => {
        RegularSipService.hangup();
    };

    const formatDuration = (sec) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    };

    const activeAccount = accounts.find(a => a.id === selectedAccountId) || accounts[0] || sipState.activeAccount;

    // Show modal if user opened it or if an incoming/active call is present
    const shouldDisplay = isOpen || sipState.callState === 'incoming' || sipState.callState === 'calling' || sipState.callState === 'connected';

    if (!shouldDisplay) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="relative w-full max-w-[370px] bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col">
                
                {/* Header: PBX Regular SIP Line */}
                <div className="p-4 bg-gradient-to-r from-purple-600 to-indigo-700 text-white flex items-center justify-between shadow-md">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-2xl bg-white/20 backdrop-blur-xs shadow-inner">
                            <PhoneCall className="h-5 w-5 text-white" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="font-bold text-sm tracking-tight">PBX SIP Dialer</h3>
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/20 text-white border border-white/30">
                                    Standard Line
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-purple-100">
                                <span className={`h-2 w-2 rounded-full ${
                                    sipState.regStatus === 'registered' ? 'bg-emerald-300 animate-pulse' :
                                    sipState.regStatus === 'connecting' ? 'bg-amber-300 animate-ping' : 'bg-rose-300'
                                }`} />
                                <span className="capitalize font-mono text-[11px]">
                                    {sipState.regStatus === 'registered' ? `Ext ${activeAccount?.extension || '103'} Online` :
                                     sipState.regStatus === 'connecting' ? 'Connecting...' : 'Disconnected'}
                                </span>
                                {sipState.regStatus !== 'registered' && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const acc = accounts.find(a => a.id === selectedAccountId) || accounts[0];
                                            if (acc) {
                                                RegularSipService.connect(acc);
                                            } else {
                                                fetchAccounts();
                                            }
                                        }}
                                        title="Reconnect Extension"
                                        className="ml-1 p-1 rounded-md hover:bg-white/20 text-white/90 hover:text-white transition cursor-pointer"
                                    >
                                        <RotateCcw className="h-3 w-3" />
                                    </button>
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

                {/* Account Selector if multiple regular SIP lines exist */}
                {accounts.length > 1 && sipState.callState === 'idle' && (
                    <div className="px-4 py-2 bg-neutral-50 dark:bg-neutral-800/50 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs">
                        <span className="text-neutral-500 font-medium">SIP Extension:</span>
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
                <div className="p-4 flex-1 flex flex-col justify-between">
                    
                    {/* STATE: INCOMING CALL */}
                    {sipState.callState === 'incoming' && (
                        <div className="py-8 flex flex-col items-center justify-center space-y-6 animate-pulse">
                            <div className="relative">
                                <div className="absolute inset-0 rounded-full bg-purple-500 blur-xl opacity-50 animate-ping" />
                                <div className="relative h-20 w-20 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 text-white flex items-center justify-center shadow-xl">
                                    <PhoneIncoming className="h-10 w-10 animate-bounce" />
                                </div>
                            </div>

                            <div className="text-center space-y-1">
                                <span className="inline-block px-3 py-1 bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 text-xs font-bold rounded-full uppercase tracking-wider">
                                    Incoming PBX Call
                                </span>
                                <h4 className="text-2xl font-black text-neutral-900 dark:text-white font-mono tracking-tight pt-1">
                                    {sipState.remoteCaller || 'Unknown Caller'}
                                </h4>
                                <p className="text-xs text-neutral-500">
                                    Line: Extension {activeAccount?.extension || '502'}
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
                                    className="h-16 w-16 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shadow-xl hover:shadow-emerald-500/40 transition transform hover:scale-110 active:scale-95 cursor-pointer ring-4 ring-emerald-400/30"
                                    title="Answer Call"
                                >
                                    <PhoneCall className="h-8 w-8" />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STATE: CALLING OR CONNECTED */}
                    {(sipState.callState === 'calling' || sipState.callState === 'connected') && (
                        <div className="py-6 flex flex-col items-center justify-center space-y-6">
                            <div className="relative">
                                <div className={`h-20 w-20 rounded-full flex items-center justify-center text-white shadow-xl transition-all ${
                                    sipState.callState === 'connected'
                                        ? 'bg-gradient-to-tr from-purple-600 to-indigo-600'
                                        : 'bg-gradient-to-tr from-amber-500 to-yellow-600 animate-pulse'
                                }`}>
                                    <User className="h-10 w-10 text-white" />
                                </div>
                            </div>

                            <div className="text-center space-y-1">
                                <h4 className="text-2xl font-black text-neutral-900 dark:text-white font-mono tracking-tight">
                                    {sipState.remoteCaller || number}
                                </h4>
                                <div className="flex items-center justify-center gap-2">
                                    <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                        {sipState.callState === 'connected' ? 'Connected (PBX Line)' : 'Calling Extension/Number...'}
                                    </span>
                                    {sipState.callState === 'connected' && (
                                        <span className="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 font-mono text-xs font-bold">
                                            {formatDuration(sipState.callDuration)}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* In-Call Controls */}
                            <div className="grid grid-cols-3 gap-3 w-full max-w-[260px] pt-2">
                                <button
                                    type="button"
                                    onClick={() => RegularSipService.toggleMute()}
                                    className={`p-3 rounded-2xl flex flex-col items-center gap-1 transition ${
                                        sipState.isMuted
                                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                            : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-neutral-200'
                                    }`}
                                >
                                    {sipState.isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                                    <span className="text-[10px] font-medium">{sipState.isMuted ? 'Unmute' : 'Mute'}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => RegularSipService.toggleHold()}
                                    className={`p-3 rounded-2xl flex flex-col items-center gap-1 transition ${
                                        sipState.isOnHold
                                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                            : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-neutral-200'
                                    }`}
                                >
                                    <Clock className="h-5 w-5" />
                                    <span className="text-[10px] font-medium">{sipState.isOnHold ? 'Resume' : 'Hold'}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowKeypadInCall(!showKeypadInCall)}
                                    className={`p-3 rounded-2xl flex flex-col items-center gap-1 transition ${
                                        showKeypadInCall
                                            ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                                            : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-neutral-200'
                                    }`}
                                >
                                    <Hash className="h-5 w-5" />
                                    <span className="text-[10px] font-medium">Keypad</span>
                                </button>
                            </div>

                            {/* In-Call Keypad (for DTMF) */}
                            {showKeypadInCall && (
                                <div className="grid grid-cols-3 gap-2 w-full max-w-[240px] pt-2">
                                    {DIALPAD_KEYS.map((k) => (
                                        <button
                                            key={k.key}
                                            type="button"
                                            onClick={() => handleKeyPress(k.key)}
                                            className="h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-purple-100 dark:hover:bg-purple-950 text-neutral-800 dark:text-neutral-100 font-bold transition"
                                        >
                                            {k.key}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* End Call Button */}
                            <div className="pt-2">
                                <button
                                    type="button"
                                    onClick={endCall}
                                    className="h-14 w-14 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-xl hover:shadow-rose-500/40 transition transform hover:scale-105 active:scale-95 cursor-pointer ring-4 ring-rose-400/20"
                                    title="End Call"
                                >
                                    <PhoneOff className="h-6 w-6" />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STATE: IDLE (DIALPAD & HISTORY) */}
                    {sipState.callState === 'idle' && (
                        <>
                            {/* Number Input Screen */}
                            <div className="relative mb-3 flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setNumber(prev => (prev.startsWith('+') ? prev.slice(1) : '+' + prev))}
                                    className="h-12 w-12 rounded-2xl bg-neutral-100 hover:bg-purple-100 dark:bg-neutral-800 dark:hover:bg-purple-950/60 text-purple-600 dark:text-purple-400 font-bold font-mono text-xl border border-neutral-200/80 dark:border-neutral-700/80 transition flex items-center justify-center shrink-0 cursor-pointer shadow-xs active:scale-95"
                                    title="Add or remove '+' country code"
                                >
                                    +
                                </button>
                                <div className="relative flex-1">
                                    <input
                                        type="text"
                                        value={number}
                                        onChange={(e) => setNumber(e.target.value)}
                                        placeholder="Enter extension or phone number..."
                                        className="w-full text-center text-xl font-bold font-mono tracking-wider py-3 px-10 rounded-2xl bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 focus:outline-none focus:ring-2 focus:ring-purple-500 text-neutral-900 dark:text-neutral-100"
                                    />
                                    {number && (
                                        <button
                                            type="button"
                                            onClick={handleBackspace}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition cursor-pointer"
                                            title="Backspace"
                                        >
                                            <Delete className="h-5 w-5" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Tabs: Keypad vs History */}
                            <div className="flex border-b border-neutral-100 dark:border-neutral-800 mb-3">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('keypad')}
                                    className={`flex-1 py-1.5 text-xs font-bold transition border-b-2 cursor-pointer ${
                                        activeTab === 'keypad'
                                            ? 'border-purple-600 text-purple-600 dark:text-purple-400'
                                            : 'border-transparent text-neutral-400 hover:text-neutral-600'
                                    }`}
                                >
                                    Dialpad
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setActiveTab('history'); fetchCallHistory(); }}
                                    className={`flex-1 py-1.5 text-xs font-bold transition border-b-2 cursor-pointer ${
                                        activeTab === 'history'
                                            ? 'border-purple-600 text-purple-600 dark:text-purple-400'
                                            : 'border-transparent text-neutral-400 hover:text-neutral-600'
                                    }`}
                                >
                                    Recent Calls ({recentCalls.length})
                                </button>
                            </div>

                            {/* TAB: KEYPAD */}
                            {activeTab === 'keypad' && (
                                <div className="grid grid-cols-3 gap-2.5 mb-4">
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
                                                    className="h-13 rounded-2xl bg-neutral-100 hover:bg-purple-50 dark:bg-neutral-800/80 dark:hover:bg-purple-950/40 text-neutral-900 dark:text-neutral-100 flex flex-col items-center justify-center transition active:scale-95 border border-neutral-200/60 dark:border-neutral-700/60 shadow-xs hover:border-purple-500/50 cursor-pointer select-none"
                                                    title="Press for 0, hold for +"
                                                >
                                                    <span className="text-xl font-bold font-mono leading-none">0</span>
                                                    <span
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            e.preventDefault();
                                                            handleKeyPress('+');
                                                        }}
                                                        className="text-[11px] font-bold text-purple-600 dark:text-purple-400 mt-0.5 leading-none px-2 py-0.5 rounded hover:bg-purple-200/60 transition cursor-pointer"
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
                                                className="h-13 rounded-2xl bg-neutral-100 hover:bg-purple-50 dark:bg-neutral-800/80 dark:hover:bg-purple-950/40 text-neutral-900 dark:text-neutral-100 flex flex-col items-center justify-center transition active:scale-95 border border-neutral-200/60 dark:border-neutral-700/60 shadow-xs hover:border-purple-500/50 cursor-pointer select-none"
                                            >
                                                <span className="text-xl font-bold font-mono leading-none">{k.key}</span>
                                                {k.sub && (
                                                    <span className="text-[9px] font-semibold tracking-widest text-neutral-400 dark:text-neutral-500 uppercase mt-0.5 leading-none">
                                                        {k.sub}
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {/* TAB: RECENT CALLS */}
                            {activeTab === 'history' && (
                                <div className="space-y-2 mb-4 max-h-[240px] overflow-y-auto pr-1">
                                    {recentCalls.length === 0 ? (
                                        <div className="py-8 text-center text-xs text-neutral-400">
                                            <Clock className="h-6 w-6 mx-auto mb-1 opacity-40" />
                                            No recent PBX calls
                                        </div>
                                    ) : (
                                        recentCalls.map((c, i) => {
                                            const isMissed = c.status === 'missed';
                                            const isOutbound = c.direction === 'outbound' || c.status === 'outgoing';
                                            const callNumber = c.number || c.caller_number || c.recipient_number || 'Unknown';
                                            const displayName = c.contact_name || (c.caller_name && !['Unknown Caller', 'SIP Outbound'].includes(c.caller_name)
                                                ? c.caller_name : callNumber);

                                            return (
                                                <div
                                                    key={c.id || i}
                                                    onClick={() => { setNumber(callNumber); setActiveTab('keypad'); }}
                                                    className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 hover:bg-purple-50 dark:hover:bg-purple-950/30 transition cursor-pointer border border-neutral-100 dark:border-neutral-800"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div className={`p-2 rounded-lg shrink-0 ${
                                                            isMissed ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600' :
                                                            isOutbound ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600' :
                                                            'bg-purple-50 dark:bg-purple-950/60 text-purple-600'
                                                        }`}>
                                                            {isMissed ? <PhoneMissed className="h-4 w-4" /> :
                                                             isOutbound ? <PhoneOutgoing className="h-4 w-4" /> :
                                                             <PhoneIncoming className="h-4 w-4" />}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="font-semibold text-xs text-neutral-800 dark:text-neutral-100 truncate flex items-center gap-1.5">
                                                                <span>{displayName}</span>
                                                                {c.duration > 0 && (
                                                                    <span className="text-[10px] font-mono px-1.5 rounded bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300">
                                                                        {c.duration_formatted || `${c.duration}s`}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="text-[10px] text-neutral-400 font-mono">{callNumber} • {c.time || c.started_at?.slice(0,10)}</div>
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); setNumber(callNumber); startCall(); }}
                                                        className="p-2 rounded-xl bg-purple-600 text-white hover:bg-purple-700 transition shrink-0 ml-2 cursor-pointer"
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
                                            : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 shadow-purple-500/30'
                                    }`}
                                >
                                    <Phone className="h-5 w-5" />
                                    <span>
                                        {sipState.regStatus !== 'registered' ? 'Connecting Extension...' : 'Dial Number'}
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
