import React, { useState, useEffect, useRef } from 'react';
import { Head, Link } from '@inertiajs/react';
import axios from 'axios';
import ClientLayout from '@/Layouts/ClientLayout';
import {
    Phone, PhoneCall, PhoneOff, Mic, MicOff, Volume2, VolumeX,
    Delete, Settings, Radio, Clock, ShieldCheck, User, ExternalLink,
    Hash, Plus, PhoneForwarded, CheckCircle2, ChevronRight, PhoneIncoming,
    PhoneMissed, PhoneOutgoing, RotateCcw, MessageSquare
} from 'lucide-react';
import { WhatsAppSipService, RegularSipService } from '@/Services/SipService';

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

export default function InboxDialer({ sipAccounts = [], quickContacts = [] }) {
    const queryParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const initialType = queryParams?.get('type') === 'regular' ? 'regular' : 'whatsapp';
    const [dialerType, setDialerType] = useState(initialType);
    const [number, setNumber] = useState('');
    const [selectedAccountId, setSelectedAccountId] = useState(null);
    const [showKeypadInCall, setShowKeypadInCall] = useState(false);
    const [recentCalls, setRecentCalls] = useState(() => {
        try {
            const cached = localStorage.getItem(`dialer_call_history_${initialType}`);
            return cached ? JSON.parse(cached) : [];
        } catch (e) {
            return [];
        }
    });
    const currentService = dialerType === 'whatsapp' ? WhatsAppSipService : RegularSipService;
    const [sipState, setSipState] = useState(currentService.getState());

    // Fetch call history from backend
    const fetchCallHistory = async (type = dialerType) => {
        try {
            const ch = type === 'whatsapp' ? 'whatsapp' : 'sip';
            const res = await axios.get('/app/inbox/sip/call-history', {
                params: { channel: ch, limit: 30 }
            });
            if (res.data?.ok && Array.isArray(res.data.calls)) {
                setRecentCalls(res.data.calls);
                try {
                    localStorage.setItem(`dialer_call_history_${type}`, JSON.stringify(res.data.calls));
                } catch (e) {}
            }
        } catch (err) {}
    };

    // Sync with active service and fetch history
    useEffect(() => {
        setSipState(currentService.getState());
        fetchCallHistory(dialerType);
        const unsubscribe = currentService.subscribe((state) => {
            setSipState(state);
            if (state.callState === 'ended' || state.callState === 'idle') {
                setTimeout(() => fetchCallHistory(dialerType), 1200);
            }
        });
        return unsubscribe;
    }, [dialerType]);

    const isWaAccount = (a) => {
        if (!a) return false;
        if (a.dialer_type === 'whatsapp') return true;
        if (a.dialer_type === 'regular' || a.dialer_type === 'messenger') return false;
        const name = (a.display_name || '').toLowerCase();
        return name.includes('whatsapp') || String(a.extension) === '501';
    };

    const isRegularAccount = (a) => {
        if (!a) return false;
        if (a.dialer_type === 'regular') return true;
        if (a.dialer_type === 'whatsapp' || a.dialer_type === 'messenger') return false;
        const name = (a.display_name || '').toLowerCase();
        const server = (a.sip_server || '').toLowerCase();
        return !name.includes('whatsapp') && !name.includes('messenger') && !server.includes('page') && String(a.extension) !== '501' && !String(a.extension).startsWith('60');
    };

    const typeAccounts = sipAccounts.filter(a => dialerType === 'whatsapp' ? isWaAccount(a) : isRegularAccount(a));
    const displayAccounts = typeAccounts.length > 0 ? typeAccounts : sipAccounts;

    // Connect to selected account if not already registered
    useEffect(() => {
        if (displayAccounts.length > 0) {
            const current = displayAccounts.find(a => a.id === selectedAccountId);
            if (!current) {
                const target = displayAccounts[0];
                setSelectedAccountId(target.id);
                currentService.connect(target);
            } else if (sipState.regStatus !== 'registered' && sipState.regStatus !== 'connecting') {
                currentService.connect(current);
            }
        }
    }, [displayAccounts, selectedAccountId, dialerType]);

    const activeAccount = displayAccounts.find(a => a.id === selectedAccountId) || displayAccounts[0] || sipState.activeAccount;

    const handleSwitchDialerType = (type) => {
        setDialerType(type);
        if (typeof window !== 'undefined' && window.history?.replaceState) {
            const newUrl = `${window.location.pathname}?type=${type}`;
            window.history.replaceState(null, '', newUrl);
        }
        const svc = type === 'whatsapp' ? WhatsAppSipService : RegularSipService;
        const candidates = sipAccounts.filter(a => type === 'whatsapp' ? isWaAccount(a) : isRegularAccount(a));
        const target = candidates.length > 0 ? candidates[0] : sipAccounts[0];
        if (target) {
            setSelectedAccountId(target.id);
            svc.connect(target);
        }
    };

    const handleAccountChange = (id) => {
        setSelectedAccountId(id);
        const acc = sipAccounts.find(a => a.id === id);
        if (acc) {
            currentService.connect(acc);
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
            currentService.sendDTMF(val);
        }
        setNumber(prev => prev + val);
    };

    const handleBackspace = () => {
        setNumber(prev => prev.slice(0, -1));
    };

    const startCall = async () => {
        if (!number.trim()) return;
        const target = number.trim();
        const success = await currentService.call(target);
        if (success) {
            axios.post('/app/inbox/sip/call-history', {
                channel: dialerType === 'whatsapp' ? 'whatsapp' : 'sip',
                direction: 'outbound',
                number: target,
                caller_name: dialerType === 'whatsapp' ? 'WhatsApp Outbound' : 'SIP Outbound',
                status: 'completed',
                duration: 0,
            }).then(() => fetchCallHistory(dialerType)).catch(() => {});
        }
    };

    const endCall = () => {
        currentService.hangup();
        setShowKeypadInCall(false);
    };

    const answerCall = () => {
        currentService.answer();
    };

    const formatDuration = (sec) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    };

    const isWhatsApp = dialerType === 'whatsapp';

    return (
        <ClientLayout title={isWhatsApp ? "WhatsApp SIP Phone & Dialer" : "SIP Phone & Web Dialer"}>
            <Head title={isWhatsApp ? "WhatsApp SIP Phone & Dialer" : "SIP Phone & Web Dialer"} />

            <div className="max-w-6xl mx-auto space-y-6">
                
                {/* Mode Switcher Tabs */}
                <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-2 bg-neutral-200/70 dark:bg-neutral-800/80 p-1.5 rounded-2xl">
                        <button
                            type="button"
                            onClick={() => handleSwitchDialerType('whatsapp')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                                isWhatsApp
                                    ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-400/30'
                                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                            }`}
                        >
                            <MessageSquare className="h-4 w-4" />
                            <span>WhatsApp SIP Dialer</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleSwitchDialerType('regular')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                                !isWhatsApp
                                    ? 'bg-purple-600 text-white shadow-md ring-2 ring-purple-400/30'
                                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                            }`}
                        >
                            <PhoneCall className="h-4 w-4" />
                            <span>Standard SIP Dialer</span>
                        </button>
                    </div>

                    <Link
                        href={route('client.inbox.setup')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:border-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/30 transition shadow-xs cursor-pointer"
                    >
                        <Settings className="h-4 w-4 text-purple-600 dark:text-purple-400" /> Manage Extensions
                    </Link>
                </div>

                {/* Page Title & Status */}
                <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">
                                {isWhatsApp ? 'WhatsApp Cloud SIP Softphone' : 'Standard IP PBX Softphone'}
                            </h1>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300/40 px-2.5 py-0.5 text-xs font-semibold">
                                {sipState.regStatus === 'registered' ? (
                                    <>
                                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                                        Line Online (Ext {activeAccount?.extension || '501'}{activeAccount?.caller_id ? ` · Caller: ${activeAccount.caller_id}` : ''})
                                    </>
                                ) : sipState.regStatus === 'connecting' ? (
                                    <>
                                        <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" />
                                        Connecting...
                                    </>
                                ) : (
                                    <>
                                        <span className="h-2 w-2 rounded-full bg-rose-500" />
                                        {sipState.lastError || 'Line Offline'}
                                    </>
                                )}
                            </span>
                            {sipState.regStatus !== 'registered' && activeAccount && (
                                <button
                                    type="button"
                                    onClick={() => currentService.connect(activeAccount)}
                                    className={`inline-flex items-center gap-1 text-xs font-semibold rounded-full px-2.5 py-0.5 transition cursor-pointer border ${
                                        isWhatsApp
                                            ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 hover:bg-emerald-100'
                                            : 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/50 border-purple-200 hover:bg-purple-100'
                                    }`}
                                >
                                    <RotateCcw className="h-3 w-3" /> Connect Line
                                </button>
                            )}
                        </div>
                        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
                            {isWhatsApp
                                ? 'Dedicated WhatsApp Cloud Voice Gateway with WebRTC Audio & Official Caller ID'
                                : 'Standard IP Telephony & BDPBX Console with WebRTC and Softphone Calling'}
                        </p>
                    </div>
                </div>

                {/* Main 2-column layout */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                    {/* Left: The Dialer Console (7 cols) */}
                    <div className="lg:col-span-7 flex flex-col items-center">
                        <div className="w-full max-w-[420px] bg-white dark:bg-neutral-900 rounded-3xl shadow-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                            
                            {/* Active Line Card Header */}
                            <div className={`p-4 border-b ${
                                isWhatsApp
                                    ? 'bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/40 dark:to-green-950/30 border-emerald-100 dark:border-neutral-800'
                                    : 'bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/40 dark:to-indigo-950/30 border-purple-100 dark:border-neutral-800'
                            }`}>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`h-9 w-9 rounded-xl flex items-center justify-center shadow-md text-white ${
                                            isWhatsApp ? 'bg-emerald-600' : 'bg-purple-600'
                                        }`}>
                                            {isWhatsApp ? <MessageSquare className="h-5 w-5" /> : <Radio className="h-5 w-5" />}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-bold text-sm text-neutral-900 dark:text-neutral-100 truncate">
                                                {activeAccount ? activeAccount.display_name : 'No Line Connected'}
                                            </p>
                                            <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono truncate">
                                                {activeAccount ? `Ext: ${activeAccount.extension} · ${activeAccount.sip_server || 'PBX'}` : 'Click Manage to connect extension'}
                                            </p>
                                        </div>
                                    </div>
                                    {activeAccount?.caller_id && (
                                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded bg-white/80 dark:bg-neutral-800 border ${
                                            isWhatsApp ? 'text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'text-purple-700 dark:text-purple-300 border-purple-200 dark:border-neutral-700'
                                        }`}>
                                            {activeAccount.caller_id}
                                        </span>
                                    )}
                                </div>

                                {displayAccounts.length > 1 && (
                                    <div className="mt-3">
                                        <select
                                            value={selectedAccountId || ''}
                                            onChange={(e) => handleAccountChange(Number(e.target.value))}
                                            className="w-full text-xs rounded-xl border-neutral-200 dark:border-neutral-700 bg-white/90 dark:bg-neutral-800 py-1.5 px-3 font-medium text-neutral-800 dark:text-neutral-200"
                                        >
                                            {displayAccounts.map(a => (
                                                <option key={a.id} value={a.id}>
                                                    Switch Line: {a.display_name} (Ext {a.extension})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>

                            {/* INCOMING CALL STATE */}
                            {sipState.callState === 'incoming' && (
                                <div className="p-8 flex flex-col items-center justify-between min-h-[420px] bg-gradient-to-b from-purple-50 to-white dark:from-neutral-900 dark:to-neutral-950">
                                    <div className="flex flex-col items-center space-y-3 mt-4">
                                        <div className="h-20 w-20 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-xl animate-bounce">
                                            <PhoneIncoming className="h-10 w-10" />
                                        </div>
                                        <div className="text-center">
                                            <h2 className="font-bold text-2xl text-neutral-900 dark:text-neutral-100 font-mono tracking-wider">
                                                {sipState.remoteCaller || 'Incoming Call'}
                                            </h2>
                                            <p className="text-xs font-bold uppercase tracking-widest text-purple-600 dark:text-purple-400 mt-1">
                                                WhatsApp / Inbound Call Ringing...
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-center gap-8 w-full pb-6">
                                        <button
                                            type="button"
                                            onClick={endCall}
                                            className="h-16 w-16 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-xl flex items-center justify-center transition transform active:scale-95 cursor-pointer"
                                            title="Decline Call"
                                        >
                                            <PhoneOff className="h-7 w-7" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={answerCall}
                                            className="h-16 w-16 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl flex items-center justify-center transition transform active:scale-95 animate-pulse cursor-pointer"
                                            title="Answer Call"
                                        >
                                            <PhoneCall className="h-7 w-7" />
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* IN CALL STATE (CALLING / CONNECTED / ENDED) */}
                            {sipState.callState !== 'idle' && sipState.callState !== 'incoming' && (
                                <div className="p-8 flex flex-col items-center justify-between min-h-[420px] bg-gradient-to-b from-neutral-50 to-white dark:from-neutral-900 dark:to-neutral-950">
                                    <div className="flex flex-col items-center space-y-3 mt-4">
                                        <div className={`h-20 w-20 rounded-full flex items-center justify-center text-white shadow-xl ${sipState.callState === 'calling' ? 'bg-amber-500 animate-pulse' : sipState.callState === 'connected' ? 'bg-emerald-600' : 'bg-red-500'}`}>
                                            <User className="h-10 w-10" />
                                        </div>
                                        <div className="text-center">
                                            <h2 className="font-bold text-2xl text-neutral-900 dark:text-neutral-100 font-mono tracking-wider">
                                                {sipState.remoteCaller || number || 'Unknown'}
                                            </h2>
                                            <p className="text-xs font-bold uppercase tracking-widest text-purple-600 dark:text-purple-400 mt-1">
                                                {sipState.callState === 'calling' && 'Calling / Ringing...'}
                                                {sipState.callState === 'connected' && `Connected · ${formatDuration(sipState.callDuration)}`}
                                                {sipState.callState === 'ended' && 'Call Terminated'}
                                            </p>
                                        </div>
                                    </div>

                                    {showKeypadInCall && sipState.callState === 'connected' && (
                                        <div className="grid grid-cols-3 gap-2 my-2 w-full max-w-[260px]">
                                            {['1','2','3','4','5','6','7','8','9','*','0','#'].map(d => (
                                                <button
                                                    key={d}
                                                    type="button"
                                                    onClick={() => currentService.sendDTMF(d)}
                                                    className="h-11 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-base font-semibold hover:bg-purple-100 dark:hover:bg-purple-900/30 transition text-neutral-800 dark:text-neutral-200 cursor-pointer"
                                                >
                                                    {d}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    <div className="w-full space-y-6">
                                        <div className="flex items-center justify-center gap-5">
                                            <button
                                                type="button"
                                                onClick={() => currentService.toggleMute()}
                                                className={`h-12 w-12 rounded-full flex items-center justify-center transition border cursor-pointer ${sipState.isMuted ? 'bg-red-50 text-red-600 border-red-300 dark:bg-red-950/40' : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700'}`}
                                            >
                                                {sipState.isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setShowKeypadInCall(k => !k)}
                                                className={`h-12 w-12 rounded-full flex items-center justify-center transition border cursor-pointer ${showKeypadInCall ? 'bg-purple-100 text-purple-700 border-purple-300 dark:bg-purple-950/60' : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700'}`}
                                            >
                                                <Hash className="h-5 w-5" />
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => currentService.toggleHold()}
                                                className={`h-12 w-12 rounded-full flex items-center justify-center transition border cursor-pointer ${sipState.isOnHold ? 'bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-950/60' : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700'}`}
                                            >
                                                {sipState.isOnHold ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                                            </button>
                                        </div>

                                        <div className="flex justify-center">
                                            <button
                                                type="button"
                                                onClick={endCall}
                                                className="h-16 w-16 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-xl flex items-center justify-center transition transform active:scale-95 cursor-pointer"
                                            >
                                                <PhoneOff className="h-7 w-7" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* IDLE DIALPAD */}
                            {sipState.callState === 'idle' && (
                                <div className="p-6">
                                    {/* Number Screen */}
                                    <div className="relative mb-5 flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setNumber(prev => (prev.startsWith('+') ? prev.slice(1) : '+' + prev))}
                                            className={`h-14 w-14 rounded-2xl border font-bold font-mono text-2xl transition flex items-center justify-center shrink-0 cursor-pointer shadow-xs active:scale-95 ${
                                                isWhatsApp
                                                    ? 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700'
                                                    : 'bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-300 dark:border-purple-700'
                                            }`}
                                            title="Add or remove '+' country code"
                                        >
                                            +
                                        </button>
                                        <div className={`relative flex-1 flex items-center rounded-2xl border px-4 py-3 ${
                                            isWhatsApp
                                                ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/60'
                                                : 'bg-neutral-50 dark:bg-neutral-800/60 border-neutral-200 dark:border-neutral-700'
                                        }`}>
                                            <input
                                                type="text"
                                                value={number}
                                                onChange={(e) => setNumber(e.target.value)}
                                                placeholder={isWhatsApp ? 'Enter WhatsApp (+8801...)' : 'Enter phone or extension...'}
                                                className="w-full bg-transparent border-0 text-center text-2xl font-bold font-mono tracking-wider text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-0"
                                            />
                                            {number && (
                                                <button
                                                    type="button"
                                                    onClick={handleBackspace}
                                                    className="absolute right-4 p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
                                                >
                                                    <Delete className="h-6 w-6" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Keypad Grid */}
                                    <div className="grid grid-cols-3 gap-3 px-2 mb-6">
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
                                                        className={`h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200/70 dark:border-neutral-700/60 flex flex-col items-center justify-center transition active:scale-95 group cursor-pointer select-none ${
                                                            isWhatsApp
                                                                ? 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-300'
                                                                : 'hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:border-purple-300'
                                                        }`}
                                                        title="Press for 0, hold for +"
                                                    >
                                                        <span className={`text-2xl font-bold text-neutral-900 dark:text-neutral-100 leading-none ${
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
                                                            className={`text-[11px] font-bold mt-1 px-2 py-0.5 rounded leading-none transition cursor-pointer ${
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
                                                    className={`h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200/70 dark:border-neutral-700/60 flex flex-col items-center justify-center transition active:scale-95 group cursor-pointer select-none ${
                                                        isWhatsApp
                                                            ? 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-300'
                                                            : 'hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:border-purple-300'
                                                    }`}
                                                >
                                                    <span className={`text-2xl font-bold text-neutral-900 dark:text-neutral-100 leading-none ${
                                                        isWhatsApp ? 'group-hover:text-emerald-600 dark:group-hover:text-emerald-400' : 'group-hover:text-purple-600 dark:group-hover:text-purple-400'
                                                    }`}>
                                                        {key}
                                                    </span>
                                                    {sub && (
                                                        <span className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 tracking-widest mt-1">
                                                            {sub}
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* Dial Call Button */}
                                    <div className="flex items-center justify-center gap-4">
                                        {number && (
                                            <button
                                                type="button"
                                                onClick={() => setNumber('')}
                                                className="text-xs font-semibold text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 px-3 py-1.5 cursor-pointer"
                                            >
                                                Clear
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={startCall}
                                            disabled={!number.trim() || sipState.regStatus !== 'registered'}
                                            className={`h-16 w-16 rounded-full disabled:opacity-40 text-white shadow-xl flex items-center justify-center transition transform active:scale-95 cursor-pointer ${
                                                isWhatsApp
                                                    ? 'bg-gradient-to-tr from-emerald-600 to-green-500 hover:from-emerald-700 hover:to-green-600 shadow-emerald-500/30'
                                                    : 'bg-gradient-to-tr from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 shadow-purple-500/30'
                                            }`}
                                            title={sipState.regStatus === 'registered' ? (isWhatsApp ? 'Call WhatsApp' : 'Start SIP Call') : 'Line offline'}
                                        >
                                            <PhoneCall className="h-7 w-7" />
                                        </button>

                                        {number && (
                                            <a
                                                href={`tel:${number}`}
                                                title="Open in MicroSIP / Desktop Softphone"
                                                className="p-3 text-neutral-400 hover:text-purple-600 dark:hover:text-purple-400 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/30 transition cursor-pointer"
                                            >
                                                <ExternalLink className="h-5 w-5" />
                                            </a>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Footer info */}
                            <div className="px-5 py-3 bg-neutral-50 dark:bg-neutral-900/80 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
                                <span className="flex items-center gap-1.5">
                                    <ShieldCheck className="h-4 w-4 text-emerald-500" /> SoftCents Cloud PBX Engine
                                </span>
                                <span className="font-mono text-[11px]">
                                    {sipState.regStatus === 'registered' ? 'WebRTC Active' : 'SIP Disconnected'}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Right: Quick Contacts & Connected Lines (5 cols) */}
                    <div className="lg:col-span-5 space-y-6">
                        
                        {/* Quick Contacts */}
                        <div className="bg-white dark:bg-neutral-900 rounded-3xl p-5 border border-neutral-200 dark:border-neutral-800 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-bold text-sm text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                                    <User className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                                    Quick Contacts (1-Click Call)
                                </h3>
                                <span className="text-xs text-neutral-400 font-mono">
                                    {quickContacts.length} numbers
                                </span>
                            </div>

                            {quickContacts.length > 0 ? (
                                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                                    {quickContacts.map(c => {
                                        const cName = [c.first_name, c.last_name].filter(Boolean).join(' ') || 'Customer';
                                        return (
                                            <div
                                                key={c.id}
                                                className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40 hover:border-purple-200 dark:hover:border-purple-800 transition"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="h-8 w-8 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold text-xs shrink-0">
                                                        {cName[0]}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 truncate">
                                                            {cName}
                                                        </p>
                                                        <p className="text-[11px] text-neutral-500 font-mono truncate">
                                                            {c.phone_e164}
                                                        </p>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setNumber(c.phone_e164)}
                                                    className="flex items-center gap-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-200 px-2.5 py-1 text-xs font-semibold transition cursor-pointer"
                                                >
                                                    <PhoneCall className="h-3 w-3" /> Dial
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="py-8 text-center text-neutral-400 text-xs">
                                    <User className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                    <p>No phone contacts found</p>
                                </div>
                            )}
                        </div>

                        {/* Recent Calls */}
                        <div className="bg-white dark:bg-neutral-900 rounded-3xl p-5 border border-neutral-200 dark:border-neutral-800 shadow-sm">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="font-bold text-sm text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                                    <Clock className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                                    {isWhatsApp ? 'Recent WhatsApp Calls' : 'Recent DID / PBX Calls'} ({recentCalls.length})
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => fetchCallHistory(dialerType)}
                                    className="text-[11px] text-neutral-500 hover:text-purple-600 dark:hover:text-purple-400 flex items-center gap-1 cursor-pointer transition"
                                    title="Refresh call history"
                                >
                                    <RotateCcw className="h-3 w-3" /> Refresh
                                </button>
                            </div>

                            {recentCalls.length > 0 ? (
                                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                                    {recentCalls.map((rc, idx) => {
                                        const isMissed = rc.status === 'missed' || (!rc.duration && rc.direction === 'inbound');
                                        const isOutbound = rc.direction === 'outbound' || rc.status === 'outgoing';
                                        const callNumber = rc.number || rc.caller_number || rc.recipient_number || 'Unknown';
                                        const displayName = rc.contact_name || (rc.caller_name && !['Unknown Caller', 'SIP Outbound', 'WhatsApp Outbound'].includes(rc.caller_name) ? rc.caller_name : callNumber);

                                        return (
                                            <div
                                                key={rc.id || idx}
                                                className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-100 dark:border-neutral-800 hover:border-purple-200 dark:hover:border-purple-900 transition text-xs"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className={`p-1.5 rounded-lg shrink-0 ${
                                                        isMissed ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60' :
                                                        isOutbound ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60' :
                                                        'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60'
                                                    }`}>
                                                        {isMissed ? <PhoneMissed className="h-3.5 w-3.5" /> :
                                                         isOutbound ? <PhoneOutgoing className="h-3.5 w-3.5" /> :
                                                         <PhoneIncoming className="h-3.5 w-3.5" />}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-semibold text-neutral-800 dark:text-neutral-100 truncate flex items-center gap-1.5">
                                                            <span className="truncate">{displayName}</span>
                                                            {rc.duration > 0 && (
                                                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                                                                    {rc.duration_formatted || `${rc.duration}s`}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] text-neutral-400 font-mono flex items-center gap-1.5">
                                                            <span>{callNumber}</span>
                                                            <span>•</span>
                                                            <span>{rc.time || rc.started_at?.slice(0, 10)}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setNumber(callNumber)}
                                                    className="p-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:hover:bg-purple-900 dark:text-purple-300 font-semibold text-xs transition cursor-pointer shrink-0 ml-2"
                                                    title="Load number to dialer"
                                                >
                                                    Redial
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-xs text-neutral-400 italic py-4 text-center">
                                    No calls recorded for this line yet.
                                </p>
                            )}
                        </div>

                        {/* SoftCents PBX Features Callout */}
                        <div className="rounded-3xl bg-gradient-to-br from-purple-900 to-indigo-900 text-white p-5 shadow-lg space-y-3">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="h-5 w-5 text-purple-300" />
                                <h4 className="font-bold text-sm">SoftCents Cloud PBX Integration</h4>
                            </div>
                            <p className="text-xs text-purple-200 leading-relaxed">
                                Use your single office hotline with unlimited WebRTC extensions. Crystal-clear voice quality, automatic call recording, and 40p/min standard call rates across all local mobile & landline networks.
                            </p>
                            <div className="pt-1 flex items-center justify-between text-xs text-purple-300">
                                <span>Support: 09617777121</span>
                                <Link href={route('client.inbox.setup')} className="underline hover:text-white font-medium">
                                    Channel Setup &rarr;
                                </Link>
                            </div>
                        </div>

                    </div>
                </div>
            </div>
        </ClientLayout>
    );
}
