import React, { useState, useEffect, useRef } from 'react';
import {
    Phone, PhoneCall, PhoneOff, Mic, MicOff, Volume2, VolumeX,
    Delete, X, Settings, RotateCcw, User, ExternalLink, ShieldCheck,
    Hash, Radio, Clock, PhoneIncoming, MessageSquare
} from 'lucide-react';
import axios from 'axios';
import SipService from '@/Services/SipService';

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

export default function SipDialerModal({
    isOpen,
    onClose,
    initialNumber = '',
    initialDialerType = 'whatsapp', // 'whatsapp' | 'regular'
    sipAccounts = [],
}) {
    const [dialerType, setDialerType] = useState(initialDialerType || 'whatsapp');
    const [number, setNumber] = useState(initialNumber || '');
    const [accounts, setAccounts] = useState(sipAccounts);
    const [selectedAccountId, setSelectedAccountId] = useState(null);
    const [showKeypadInCall, setShowKeypadInCall] = useState(false);
    const [recentCalls, setRecentCalls] = useState([]);
    const [activeTab, setActiveTab] = useState('keypad'); // 'keypad' | 'history'
    const [sipState, setSipState] = useState(SipService.getState());

    // Sync with SipService
    useEffect(() => {
        const unsubscribe = SipService.subscribe((state) => {
            setSipState(state);
        });
        return unsubscribe;
    }, []);

    // Sync initial number & initial dialer type
    useEffect(() => {
        if (initialNumber) {
            setNumber(initialNumber);
        }
    }, [initialNumber]);

    useEffect(() => {
        if (initialDialerType) {
            setDialerType(initialDialerType);
        }
    }, [initialDialerType]);

    // Filter accounts by dialer type
    const isWaAccount = (a) => {
        const t = a.dialer_type || '';
        const server = a.sip_server || '';
        const name = a.display_name || '';
        return t === 'whatsapp' || server.includes('wa') || name.toLowerCase().includes('whatsapp');
    };

    const typeAccounts = accounts.filter(a => {
        if (dialerType === 'whatsapp') {
            return isWaAccount(a);
        }
        return !isWaAccount(a);
    });

    const displayAccounts = typeAccounts.length > 0 ? typeAccounts : accounts;

    // Load SIP accounts if empty
    useEffect(() => {
        const fetchAccounts = () => {
            const url = typeof route === 'function' ? route('client.inbox.sip.accounts') : '/app/inbox/sip/accounts';
            axios.get(url)
                .then(res => {
                    const data = res.data ?? [];
                    setAccounts(data);
                    if (data.length > 0) {
                        const targetAcc = (dialerType === 'whatsapp'
                            ? data.find(isWaAccount)
                            : data.find(a => !isWaAccount(a))) || data[0];
                        setSelectedAccountId(targetAcc.id);
                        SipService.connect(targetAcc);
                    }
                })
                .catch(() => {
                    axios.get('/app/inbox/sip/accounts')
                        .then(res => {
                            const data = res.data ?? [];
                            setAccounts(data);
                            if (data.length > 0) {
                                const targetAcc = (dialerType === 'whatsapp'
                                    ? data.find(isWaAccount)
                                    : data.find(a => !isWaAccount(a))) || data[0];
                                setSelectedAccountId(targetAcc.id);
                                SipService.connect(targetAcc);
                            }
                        })
                        .catch(() => {});
                });
        };

        if (accounts.length === 0) {
            fetchAccounts();
        } else {
            const currentAcc = accounts.find(a => a.id === selectedAccountId);
            // If current account does not match current dialerType, switch to appropriate one
            if (!currentAcc || (dialerType === 'whatsapp' && !isWaAccount(currentAcc)) || (dialerType === 'regular' && isWaAccount(currentAcc))) {
                const target = displayAccounts[0];
                if (target && target.id !== selectedAccountId) {
                    setSelectedAccountId(target.id);
                    SipService.connect(target);
                }
            } else if (currentAcc && sipState.regStatus !== 'registered' && sipState.regStatus !== 'connecting') {
                SipService.connect(currentAcc);
            }
        }
    }, [accounts, dialerType]);

    // Switch dialer type
    const handleSwitchDialerType = (type) => {
        setDialerType(type);
        const candidates = accounts.filter(a => type === 'whatsapp' ? isWaAccount(a) : !isWaAccount(a));
        const target = candidates.length > 0 ? candidates[0] : accounts[0];
        if (target) {
            setSelectedAccountId(target.id);
            SipService.connect(target);
        }
    };

    // When selected account changes
    const handleAccountChange = (id) => {
        setSelectedAccountId(id);
        const acc = accounts.find(a => a.id === id);
        if (acc) {
            SipService.connect(acc);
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

    // Handle key press
    const handleKeyPress = (val) => {
        if (val !== '+') {
            SipService.sendDTMF(val);
        }
        setNumber(prev => prev + val);
    };

    // Backspace
    const handleBackspace = () => {
        setNumber(prev => prev.slice(0, -1));
    };

    // Start Call
    const startCall = () => {
        if (!number.trim()) return;
        const success = SipService.call(number.trim());
        if (success) {
            setRecentCalls(prev => [
                {
                    number: number.trim(),
                    type: dialerType,
                    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    status: 'outgoing'
                },
                ...prev.slice(0, 9)
            ]);
        }
    };

    // End Call
    const endCall = () => {
        SipService.hangup();
        setShowKeypadInCall(false);
    };

    // Answer Incoming Call
    const answerCall = () => {
        SipService.answer();
    };

    // Format duration
    const formatDuration = (sec) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    };

    const activeAccount = displayAccounts.find(a => a.id === selectedAccountId) || displayAccounts[0] || sipState.activeAccount;

    // Show modal if isOpen or if an active call/incoming call is ringing
    const shouldDisplay = isOpen || sipState.callState === 'incoming' || sipState.callState === 'calling' || sipState.callState === 'connected';

    if (!shouldDisplay) return null;

    const isWhatsApp = dialerType === 'whatsapp';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="relative w-full max-w-[370px] bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col">
                
                {/* Mode Selector Tabs (WhatsApp SIP vs Regular SIP) */}
                {sipState.callState === 'idle' && (
                    <div className="p-2.5 bg-neutral-100/90 dark:bg-neutral-800/80 border-b border-neutral-200 dark:border-neutral-700/80">
                        <div className="grid grid-cols-2 p-1 bg-neutral-200/80 dark:bg-neutral-900/90 rounded-2xl gap-1">
                            <button
                                type="button"
                                onClick={() => handleSwitchDialerType('whatsapp')}
                                className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                                    isWhatsApp
                                        ? 'bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-500/50'
                                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                                }`}
                            >
                                <MessageSquare className="h-3.5 w-3.5" />
                                <span>WhatsApp SIP</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSwitchDialerType('regular')}
                                className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                                    !isWhatsApp
                                        ? 'bg-purple-600 text-white shadow-sm ring-1 ring-purple-500/50'
                                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                                }`}
                            >
                                <PhoneCall className="h-3.5 w-3.5" />
                                <span>SIP Dialer</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* Header / Line status */}
                <div className={`flex items-center justify-between px-4 py-3 border-b border-neutral-200/80 dark:border-neutral-700 ${
                    isWhatsApp ? 'bg-emerald-50/60 dark:bg-emerald-950/20' : 'bg-purple-50/60 dark:bg-purple-950/20'
                }`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`h-8 w-8 rounded-xl flex items-center justify-center border shadow-xs ${
                            isWhatsApp
                                ? 'bg-emerald-100 dark:bg-emerald-900/50 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-300'
                                : 'bg-purple-100 dark:bg-purple-900/50 border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-300'
                        }`}>
                            {isWhatsApp ? <MessageSquare className="h-4 w-4" /> : <Radio className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <span className="font-bold text-xs text-neutral-900 dark:text-neutral-100 truncate">
                                    {isWhatsApp ? 'WhatsApp SIP Dialer' : 'Standard SIP Dialer'}
                                </span>
                                {sipState.regStatus === 'registered' ? (
                                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" title="Online" />
                                ) : sipState.regStatus === 'connecting' ? (
                                    <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" title="Connecting" />
                                ) : (
                                    <span className="h-2 w-2 rounded-full bg-rose-500" title={sipState.lastError || 'Offline'} />
                                )}
                            </div>
                            <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate font-mono">
                                {sipState.regStatus === 'registered'
                                    ? `Ext: ${activeAccount?.extension || '501'} · ${activeAccount?.caller_id ? `Caller: ${activeAccount.caller_id}` : 'Line Active'}`
                                    : sipState.regStatus === 'connecting'
                                    ? 'Connecting to PBX...'
                                    : sipState.lastError || 'Not Registered'}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        {sipState.regStatus !== 'registered' && activeAccount && (
                            <button
                                type="button"
                                onClick={() => SipService.connect(activeAccount)}
                                title="Reconnect SIP line"
                                className={`flex items-center gap-1 text-[10px] font-semibold border rounded-lg px-2 py-1 transition cursor-pointer ${
                                    isWhatsApp
                                        ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-200'
                                        : 'text-purple-700 dark:text-purple-300 bg-purple-100/70 dark:bg-purple-950/60 border-purple-300 dark:border-purple-800 hover:bg-purple-200'
                                }`}
                            >
                                <RotateCcw className="h-3 w-3" /> Connect
                            </button>
                        )}
                        {onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-full p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Account selector dropdown if multiple accounts in current type */}
                {displayAccounts.length > 1 && (
                    <div className="px-4 py-1.5 bg-neutral-50 dark:bg-neutral-800/40 border-b border-neutral-200 dark:border-neutral-700">
                        <select
                            value={selectedAccountId || ''}
                            onChange={(e) => handleAccountChange(Number(e.target.value))}
                            className="w-full text-xs rounded-md border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 py-1 px-2 text-neutral-700 dark:text-neutral-300 focus:ring-emerald-500"
                        >
                            {displayAccounts.map(acc => (
                                <option key={acc.id} value={acc.id}>
                                    {acc.display_name} - {acc.extension} ({acc.caller_id || acc.sip_server || 'PBX'})
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {/* Sub-Tabs: Keypad vs History (when idle) */}
                {sipState.callState === 'idle' && (
                    <div className="flex border-b border-neutral-200 dark:border-neutral-800 text-xs">
                        <button
                            type="button"
                            onClick={() => setActiveTab('keypad')}
                            className={`flex-1 py-2 font-medium text-center transition cursor-pointer ${
                                activeTab === 'keypad'
                                    ? isWhatsApp
                                        ? 'border-b-2 border-emerald-600 text-emerald-600 dark:text-emerald-400 font-semibold'
                                        : 'border-b-2 border-purple-600 text-purple-600 dark:text-purple-400 font-semibold'
                                    : 'text-neutral-500 hover:text-neutral-700 dark:text-neutral-400'
                            }`}
                        >
                            Dialpad
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('history')}
                            className={`flex-1 py-2 font-medium text-center transition cursor-pointer ${
                                activeTab === 'history'
                                    ? isWhatsApp
                                        ? 'border-b-2 border-emerald-600 text-emerald-600 dark:text-emerald-400 font-semibold'
                                        : 'border-b-2 border-purple-600 text-purple-600 dark:text-purple-400 font-semibold'
                                    : 'text-neutral-500 hover:text-neutral-700 dark:text-neutral-400'
                            }`}
                        >
                            Recent Calls
                        </button>
                    </div>
                )}

                {/* INCOMING CALL OVERLAY */}
                {sipState.callState === 'incoming' && (
                    <div className="p-6 flex flex-col items-center justify-between flex-1 min-h-[360px] bg-gradient-to-b from-emerald-50 to-white dark:from-neutral-900 dark:to-neutral-950">
                        <div className="flex flex-col items-center space-y-2 mt-4">
                            <div className="h-16 w-16 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg animate-bounce">
                                <PhoneIncoming className="h-8 w-8" />
                            </div>
                            <div className="text-center">
                                <h3 className="font-bold text-lg text-neutral-900 dark:text-neutral-100 font-mono tracking-wide">
                                    {sipState.remoteCaller || 'Incoming Call'}
                                </h3>
                                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mt-1">
                                    WhatsApp / SIP Inbound Ringing...
                                </p>
                            </div>
                        </div>

                        {/* Answer / Reject buttons */}
                        <div className="flex items-center justify-center gap-8 w-full pb-4">
                            <button
                                type="button"
                                onClick={endCall}
                                className="h-14 w-14 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-lg flex items-center justify-center transition transform active:scale-95 cursor-pointer"
                                title="Decline Call"
                            >
                                <PhoneOff className="h-6 w-6" />
                            </button>
                            <button
                                type="button"
                                onClick={answerCall}
                                className="h-14 w-14 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg flex items-center justify-center transition transform active:scale-95 animate-pulse cursor-pointer"
                                title="Answer Call"
                            >
                                <PhoneCall className="h-6 w-6" />
                            </button>
                        </div>
                    </div>
                )}

                {/* ACTIVE CALL / CALLING / ENDED SCREEN */}
                {sipState.callState !== 'idle' && sipState.callState !== 'incoming' && (
                    <div className="p-6 flex flex-col items-center justify-between flex-1 min-h-[360px] bg-gradient-to-b from-neutral-50 to-white dark:from-neutral-900 dark:to-neutral-950">
                        <div className="flex flex-col items-center space-y-2 mt-4">
                            <div className={`h-16 w-16 rounded-full flex items-center justify-center text-white shadow-lg ${
                                sipState.callState === 'calling' ? 'bg-amber-500 animate-pulse' : sipState.callState === 'connected' ? 'bg-emerald-600' : 'bg-red-500'
                            }`}>
                                <User className="h-8 w-8" />
                            </div>
                            <div className="text-center">
                                <h3 className="font-bold text-lg text-neutral-900 dark:text-neutral-100 font-mono tracking-wide">
                                    {sipState.remoteCaller || number || 'Unknown'}
                                </h3>
                                <p className={`text-xs font-semibold uppercase tracking-wider mt-1 ${isWhatsApp ? 'text-emerald-600 dark:text-emerald-400' : 'text-purple-600 dark:text-purple-400'}`}>
                                    {sipState.callState === 'calling' && 'Calling / Ringing...'}
                                    {sipState.callState === 'connected' && `In Call · ${formatDuration(sipState.callDuration)}`}
                                    {sipState.callState === 'ended' && 'Call Ended'}
                                </p>
                            </div>
                        </div>

                        {/* Mid-call keypad if toggled */}
                        {showKeypadInCall && sipState.callState === 'connected' && (
                            <div className="grid grid-cols-3 gap-2 my-2 w-full max-w-[240px]">
                                {['1','2','3','4','5','6','7','8','9','*','0','#'].map(d => (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => SipService.sendDTMF(d)}
                                        className={`h-10 rounded-lg text-sm font-semibold transition text-neutral-800 dark:text-neutral-200 cursor-pointer ${
                                            isWhatsApp
                                                ? 'bg-neutral-100 dark:bg-neutral-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/30'
                                                : 'bg-neutral-100 dark:bg-neutral-800 hover:bg-purple-100 dark:hover:bg-purple-900/30'
                                        }`}
                                    >
                                        {d}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* In-call action controls */}
                        <div className="w-full space-y-6">
                            <div className="flex items-center justify-center gap-4">
                                <button
                                    type="button"
                                    onClick={() => SipService.toggleMute()}
                                    title={sipState.isMuted ? 'Unmute' : 'Mute'}
                                    className={`h-12 w-12 rounded-full flex items-center justify-center transition border cursor-pointer ${sipState.isMuted ? 'bg-red-50 text-red-600 border-red-300 dark:bg-red-950/40' : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700'}`}
                                >
                                    {sipState.isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowKeypadInCall(k => !k)}
                                    title="Toggle Dialpad"
                                    className={`h-12 w-12 rounded-full flex items-center justify-center transition border cursor-pointer ${
                                        showKeypadInCall
                                            ? isWhatsApp
                                                ? 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60'
                                                : 'bg-purple-100 text-purple-700 border-purple-300 dark:bg-purple-950/60'
                                            : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700'
                                    }`}
                                >
                                    <Hash className="h-5 w-5" />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => SipService.toggleHold()}
                                    title={sipState.isOnHold ? 'Resume' : 'Hold'}
                                    className={`h-12 w-12 rounded-full flex items-center justify-center transition border cursor-pointer ${sipState.isOnHold ? 'bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-950/60' : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700'}`}
                                >
                                    {sipState.isOnHold ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                                </button>
                            </div>

                            {/* End call button */}
                            <div className="flex justify-center">
                                <button
                                    type="button"
                                    onClick={endCall}
                                    className="h-14 w-14 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-lg flex items-center justify-center transition transform active:scale-95 cursor-pointer"
                                >
                                    <PhoneOff className="h-6 w-6" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* IDLE: KEYPAD TAB */}
                {sipState.callState === 'idle' && activeTab === 'keypad' && (
                    <div className="p-4 flex flex-col justify-between">
                        
                        {/* Number Display & Input */}
                        <div className="relative mb-3 flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setNumber(prev => (prev.startsWith('+') ? prev.slice(1) : '+' + prev))}
                                className={`h-11 w-11 rounded-2xl border font-bold font-mono text-xl transition flex items-center justify-center shrink-0 cursor-pointer shadow-xs active:scale-95 ${
                                    isWhatsApp
                                        ? 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700'
                                        : 'bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-300 dark:border-purple-700'
                                }`}
                                title="Add or remove '+' country code"
                            >
                                +
                            </button>
                            <div className={`relative flex-1 flex items-center rounded-2xl border px-3 py-2 ${
                                isWhatsApp
                                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/60'
                                    : 'bg-neutral-50 dark:bg-neutral-800/60 border-neutral-200 dark:border-neutral-700'
                            }`}>
                                <input
                                    type="text"
                                    value={number}
                                    onChange={(e) => setNumber(e.target.value)}
                                    placeholder={isWhatsApp ? 'Enter WhatsApp (+8801...)' : 'Dial number or Ext...'}
                                    className="w-full bg-transparent border-0 text-center text-xl font-bold font-mono tracking-wider text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-0"
                                />
                                {number && (
                                    <button
                                        type="button"
                                        onClick={handleBackspace}
                                        className="absolute right-3 p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
                                    >
                                        <Delete className="h-5 w-5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Dialpad grid */}
                        <div className="grid grid-cols-3 gap-2.5 px-2 mb-4">
                            {DIALPAD_KEYS.map(({ key, sub }) => {
                                if (key === '0') {
                                    return (
                                        <button
                                            key={key}
                                            type="button"
                                            onMouseDown={handlePressZeroStart}
                                            onMouseUp={handlePressZeroEnd}
                                            onMouseLeave={handlePressZeroCancel}
                                            onTouchStart={handlePressZeroStart}
                                            onTouchEnd={(e) => { e.preventDefault(); handlePressZeroEnd(); }}
                                            onTouchCancel={handlePressZeroCancel}
                                            onClick={(e) => e.preventDefault()}
                                            className={`h-13 rounded-2xl bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200/60 dark:border-neutral-700/60 flex flex-col items-center justify-center transition active:scale-95 group cursor-pointer select-none ${
                                                isWhatsApp
                                                    ? 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-300'
                                                    : 'hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:border-purple-300'
                                            }`}
                                            title="Press for 0, hold for +"
                                        >
                                            <span className={`text-xl font-bold text-neutral-900 dark:text-neutral-100 leading-none ${
                                                isWhatsApp ? 'group-hover:text-emerald-600 dark:group-hover:text-emerald-400' : 'group-hover:text-purple-600 dark:group-hover:text-purple-400'
                                            }`}>
                                                0
                                            </span>
                                            <span
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    e.preventDefault();
                                                    handleKeyPress('+');
                                                }}
                                                className={`text-[11px] font-bold mt-0.5 px-2 py-0.5 rounded leading-none transition cursor-pointer ${
                                                    isWhatsApp
                                                        ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-200/50'
                                                        : 'text-purple-600 dark:text-purple-400 hover:bg-purple-200/50'
                                                }`}
                                                title="Tap here or hold 0 for +"
                                            >
                                                +
                                            </span>
                                        </button>
                                    );
                                }
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => handleKeyPress(key)}
                                        className={`h-13 rounded-2xl bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200/60 dark:border-neutral-700/60 flex flex-col items-center justify-center transition active:scale-95 group cursor-pointer select-none ${
                                            isWhatsApp
                                                ? 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-300'
                                                : 'hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:border-purple-300'
                                        }`}
                                    >
                                        <span className={`text-xl font-bold text-neutral-900 dark:text-neutral-100 leading-none ${
                                            isWhatsApp ? 'group-hover:text-emerald-600 dark:group-hover:text-emerald-400' : 'group-hover:text-purple-600 dark:group-hover:text-purple-400'
                                        }`}>
                                            {key}
                                        </span>
                                        {sub && (
                                            <span className="text-[9px] font-semibold text-neutral-400 dark:text-neutral-500 tracking-widest mt-0.5">
                                                {sub}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Call action button */}
                        <div className="flex items-center justify-center gap-3 pt-1">
                            {number && (
                                <button
                                    type="button"
                                    onClick={() => setNumber('')}
                                    className="text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 px-2 py-1 cursor-pointer"
                                >
                                    Clear
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={startCall}
                                disabled={!number.trim() || sipState.regStatus !== 'registered'}
                                className={`h-14 w-14 rounded-full disabled:opacity-40 text-white shadow-lg flex items-center justify-center transition transform active:scale-95 cursor-pointer ${
                                    isWhatsApp
                                        ? 'bg-gradient-to-tr from-emerald-600 to-green-500 hover:from-emerald-700 hover:to-green-600 shadow-emerald-500/30'
                                        : 'bg-gradient-to-tr from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 shadow-purple-500/30'
                                }`}
                                title={sipState.regStatus === 'registered' ? (isWhatsApp ? 'Call WhatsApp' : 'Start SIP Call') : 'Line not ready'}
                            >
                                <PhoneCall className="h-6 w-6" />
                            </button>

                            {number && (
                                <a
                                    href={`tel:${number}`}
                                    title="Open in MicroSIP / Desktop Softphone"
                                    className="p-2 text-neutral-400 hover:text-purple-600 dark:hover:text-purple-400 rounded-lg cursor-pointer"
                                >
                                    <ExternalLink className="h-4 w-4" />
                                </a>
                            )}
                        </div>
                    </div>
                )}

                {/* IDLE: HISTORY TAB */}
                {sipState.callState === 'idle' && activeTab === 'history' && (
                    <div className="p-4 flex-1 min-h-[300px] overflow-y-auto space-y-2">
                        {recentCalls.length === 0 ? (
                            <div className="py-12 text-center text-neutral-400 text-xs">
                                <Clock className="h-8 w-8 mx-auto mb-2 opacity-40" />
                                <p>No recent calls</p>
                            </div>
                        ) : (
                            recentCalls.map((call, idx) => (
                                <div
                                    key={idx}
                                    className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40 hover:bg-neutral-100/60 transition"
                                >
                                    <div className="flex items-center gap-2">
                                        <div className={`h-7 w-7 rounded-full flex items-center justify-center ${
                                            call.type === 'whatsapp'
                                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                                                : 'bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400'
                                        }`}>
                                            {call.type === 'whatsapp' ? <MessageSquare className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
                                        </div>
                                        <div>
                                            <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 font-mono">
                                                {call.number}
                                            </p>
                                            <span className="text-[10px] text-neutral-400">{call.time} · {call.type === 'whatsapp' ? 'WhatsApp' : 'SIP'}</span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setNumber(call.number);
                                            if (call.type) setDialerType(call.type);
                                            setActiveTab('keypad');
                                        }}
                                        className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 transition cursor-pointer"
                                    >
                                        <PhoneCall className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* Footer notes */}
                <div className="px-4 py-2 bg-neutral-50 dark:bg-neutral-900/80 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-[11px] text-neutral-400">
                    <span className="flex items-center gap-1">
                        <ShieldCheck className="h-3 w-3 text-emerald-500" />
                        {isWhatsApp ? 'WhatsApp PBX Gateway' : 'SoftCents BDPBX Engine'}
                    </span>
                    <span className="font-mono text-[10px]">
                        {sipState.regStatus === 'registered' ? 'WebRTC Active' : 'SIP Disconnected'}
                    </span>
                </div>
            </div>
        </div>
    );
}
