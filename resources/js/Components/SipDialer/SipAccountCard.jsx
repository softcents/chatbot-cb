import React, { useState } from 'react';
import {
    Phone, PhoneCall, Plus, Trash2, Edit2, Settings, ShieldCheck,
    Check, AlertTriangle, ExternalLink, RefreshCw, X, Radio, Server,
    Bot, ChevronDown, MessageSquare, User, MessageCircle, Eye, EyeOff
} from 'lucide-react';
import { router } from '@inertiajs/react';

function LocalChatbotSelector({ channelAccountId, currentChatbotId, chatbots }) {
    const [saving, setSaving] = useState(false);
    const [value, setValue] = useState(currentChatbotId ? String(currentChatbotId) : '');

    const handleChange = (e) => {
        const next = e.target.value;
        setValue(next);
        setSaving(true);
        router.patch(
            route('client.inbox.setup.assign-chatbot', { channelAccount: channelAccountId }),
            { chatbot_id: next === '' ? null : Number(next) },
            { preserveScroll: true, onFinish: () => setSaving(false) },
        );
    };

    return (
        <div className="flex items-center gap-2">
            <Bot className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
            <div className="relative flex-1">
                <select
                    value={value}
                    onChange={handleChange}
                    disabled={saving}
                    className="w-full appearance-none rounded-lg border border-purple-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 pl-2.5 pr-7 py-1 text-xs disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-purple-500/30"
                >
                    <option value="">No Chatbot (Human Agent)</option>
                    {chatbots.map(bot => (
                        <option key={bot.id} value={String(bot.id)}>{bot.name}</option>
                    ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-neutral-400" />
            </div>
        </div>
    );
}

export default function SipAccountCard({
    sipAccounts = [],
    chatbots = [],
    teamMembers = [],
    messengerAccounts = [],
    onOpenDialer,
}) {
    const [showModal, setShowModal] = useState(false);
    const [editingAccount, setEditingAccount] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    // Form fields
    const [displayName, setDisplayName] = useState('');
    const [dialerType, setDialerType] = useState('whatsapp');
    const [extension, setExtension] = useState('');
    const [sipServer, setSipServer] = useState('2sc-wa.bdpbx.com');
    const [websocketUrl, setWebsocketUrl] = useState('wss://cb.softcents.com/sip-ws');
    const [password, setPassword] = useState('');
    const [callerId, setCallerId] = useState('');
    const [port, setPort] = useState(5060);
    const [transport, setTransport] = useState('wss');
    const [selectedChatbotId, setSelectedChatbotId] = useState('');
    const [assignedUserId, setAssignedUserId] = useState('');
    const [linkedPageId, setLinkedPageId] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const openAddModal = () => {
        setEditingAccount(null);
        setDisplayName('');
        setDialerType('regular');
        setExtension('');
        setSipServer('');
        setWebsocketUrl('');
        setPassword('');
        setCallerId('');
        setPort(5060);
        setTransport('wss');
        setSelectedChatbotId('');
        setAssignedUserId('');
        setLinkedPageId('');
        setShowPassword(false);
        setShowModal(true);
    };

    const openEditModal = (acc) => {
        setEditingAccount(acc);
        setDisplayName(acc.display_name || '');
        const server = acc.sip_server || (acc.dialer_type === 'whatsapp' ? '2sc-wa.bdpbx.com' : (acc.dialer_type === 'messenger' ? '2sc-page.bdpbx.com' : '2sc.bdpbx.com'));
        setDialerType(acc.dialer_type || (acc.extension === '503' || acc.display_name?.toLowerCase().includes('messenger') ? 'messenger' : (server.includes('wa') ? 'whatsapp' : 'regular')));
        setExtension(acc.extension || acc.phone_number_id || '');
        setSipServer(server);
        let defaultWs = acc.websocket_url;
        if (!defaultWs || defaultWs.includes('/wss') || defaultWs.includes('/ws') || defaultWs.includes(':7443') || (defaultWs.includes('cb.softcents.com/sip-ws') && server === '2sc.bdpbx.com')) {
            defaultWs = server === '2sc.bdpbx.com' ? 'wss://cb.softcents.com/sip-2sc-ws' : 'wss://cb.softcents.com/sip-ws';
        }
        setWebsocketUrl(defaultWs);
        setPassword(acc.password || '');
        setCallerId(acc.caller_id || '');
        setPort(acc.port || 5060);
        setTransport(acc.transport || 'wss');
        setSelectedChatbotId(acc.ai_chatbot_id || '');
        setAssignedUserId(acc.assigned_user_id ? String(acc.assigned_user_id) : '');
        setLinkedPageId(acc.linked_page_id || '');
        setShowPassword(false);
        setShowModal(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setSubmitting(true);

        const payload = {
            id: editingAccount ? editingAccount.id : null,
            display_name: displayName,
            dialer_type: dialerType,
            extension,
            sip_server: sipServer,
            websocket_url: websocketUrl,
            password: password || undefined,
            caller_id: callerId || undefined,
            port: Number(port) || 5060,
            transport,
            ai_chatbot_id: selectedChatbotId ? Number(selectedChatbotId) : null,
            assigned_user_id: assignedUserId ? Number(assignedUserId) : null,
            linked_page_id: dialerType === 'messenger' && linkedPageId ? linkedPageId : null,
        };

        router.post(route('client.inbox.setup.sip.store'), payload, {
            preserveScroll: true,
            onSuccess: () => {
                setShowModal(false);
                setSubmitting(false);
            },
            onError: () => {
                setSubmitting(false);
            },
        });
    };

    const handleDelete = (acc) => {
        if (!confirm(`Are you sure you want to disconnect SIP extension ${acc.display_name || acc.extension}?`)) return;

        setDeletingId(acc.id);
        router.delete(route('client.inbox.setup.sip.destroy', { channelAccount: acc.id }), {
            preserveScroll: true,
            onFinish: () => setDeletingId(null),
        });
    };

    return (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shadow-sm flex flex-col justify-between overflow-hidden">
            <div>
                {/* Header */}
                <div className="flex items-center justify-between gap-3 p-4 border-b border-neutral-100 dark:border-neutral-800">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="rounded-xl p-2 bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0">
                            <PhoneCall className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100 truncate">
                                SIP Phone & Dialer (PBX)
                            </h3>
                            <p className="text-xs text-neutral-400 truncate">
                                BDPBX & Cloud IP PBX WebRTC
                            </p>
                        </div>
                    </div>
                    <span className="rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 px-2 py-0.5 text-xs font-bold">
                        {sipAccounts.length}
                    </span>
                </div>

                {/* Content body */}
                <div className="p-4 space-y-3">
                    {/* Active accounts list */}
                    {sipAccounts.length > 0 ? (
                        <div className="space-y-2.5">
                            {sipAccounts.map(acc => {
                                const isWa = acc.dialer_type === 'whatsapp' || (!acc.dialer_type && (acc.sip_server?.includes('wa') || acc.display_name?.toLowerCase().includes('whatsapp')));
                                const isMessenger = acc.dialer_type === 'messenger' || acc.display_name?.toLowerCase().includes('messenger') || acc.display_name?.toLowerCase().includes('facebook') || String(acc.extension) === '503';
                                const dialerMode = isWa ? 'whatsapp' : (isMessenger ? 'messenger' : 'regular');

                                return (
                                <div
                                    key={acc.id}
                                    className={`rounded-xl border p-3 transition ${
                                        isWa
                                            ? 'border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/20 hover:border-emerald-300'
                                            : isMessenger
                                            ? 'border-blue-200 dark:border-blue-900/40 bg-blue-50/30 dark:bg-blue-950/20 hover:border-blue-300'
                                            : 'border-purple-100 dark:border-purple-900/40 bg-purple-50/30 dark:bg-purple-950/20 hover:border-purple-200'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <div className={`h-2 w-2 rounded-full animate-pulse ${isMessenger ? 'bg-blue-500' : 'bg-emerald-500'}`} />
                                            <span className="font-semibold text-xs text-neutral-800 dark:text-neutral-200 truncate">
                                                {acc.display_name}
                                            </span>
                                            <span className={`shrink-0 rounded px-1.5 py-0.2 text-[9px] font-bold ${
                                                isWa
                                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                                                    : isMessenger
                                                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300'
                                                    : 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300'
                                            }`}>
                                                {isWa ? 'WhatsApp Line' : (isMessenger ? 'Messenger Line' : 'SIP Softphone')} (Ext {acc.extension})
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => onOpenDialer && onOpenDialer(acc.caller_id || '', dialerMode)}
                                                title={isWa ? 'Open WhatsApp SIP Dialer' : (isMessenger ? 'Open Messenger SIP Dialer' : 'Open SIP Dialer')}
                                                className={`p-1 rounded-lg transition cursor-pointer ${
                                                    isWa
                                                        ? 'text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-950/50'
                                                        : isMessenger
                                                        ? 'text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-950/50'
                                                        : 'text-purple-600 hover:bg-purple-100 dark:hover:bg-purple-950/50'
                                                }`}
                                            >
                                                {isWa ? <MessageSquare className="h-3.5 w-3.5" /> : (isMessenger ? <MessageCircle className="h-3.5 w-3.5" /> : <PhoneCall className="h-3.5 w-3.5" />)}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(acc)}
                                                title="Edit Settings"
                                                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                                            >
                                                <Edit2 className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(acc)}
                                                disabled={deletingId === acc.id}
                                                title="Disconnect"
                                                className="p-1 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition disabled:opacity-50 cursor-pointer"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-2 font-mono flex-wrap">
                                        <span>Server: {acc.sip_server || '2sc-wa.bdpbx.com'}</span>
                                        {acc.caller_id && <span>· Caller ID: {acc.caller_id}</span>}
                                    </div>

                                    {/* Assigned Agent */}
                                    <div className="flex items-center gap-1.5 text-[11px] mt-1.5 flex-wrap">
                                        <User className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                                        <span className="text-neutral-500 dark:text-neutral-400">Assigned: </span>
                                        {acc.assigned_user ? (
                                            <span className="font-semibold text-indigo-600 dark:text-indigo-400 truncate">
                                                {acc.assigned_user.name} ({acc.assigned_user.email})
                                            </span>
                                        ) : (
                                            <span className="font-medium text-neutral-500 dark:text-neutral-400 italic">
                                                Shared (All Team Members)
                                            </span>
                                        )}
                                    </div>

                                    {/* AI Bot Selector */}
                                    <div className="mt-2 pt-2 border-t border-neutral-200/60 dark:border-neutral-800">
                                        <LocalChatbotSelector
                                            channelAccountId={acc.id}
                                            currentChatbotId={acc.ai_chatbot_id}
                                            chatbots={chatbots}
                                        />
                                    </div>
                                </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="text-center py-6">
                            <div className="mx-auto mb-2 rounded-2xl w-12 h-12 flex items-center justify-center bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 opacity-80">
                                <Radio className="h-6 w-6" />
                            </div>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">No SIP extensions linked yet</p>
                            <p className="text-[11px] text-neutral-400 mt-0.5">Connect any IP PBX extension to make & receive calls</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Actions */}
            <div className="p-4 pt-0 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={() => onOpenDialer && onOpenDialer('', 'whatsapp')}
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 text-xs font-semibold shadow-sm transition active:scale-[0.99] cursor-pointer"
                    >
                        <MessageSquare className="h-3.5 w-3.5" /> WhatsApp Dialer
                    </button>
                    <button
                        type="button"
                        onClick={() => onOpenDialer && onOpenDialer('', 'regular')}
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white px-3 py-2 text-xs font-semibold shadow-sm transition active:scale-[0.99] cursor-pointer"
                    >
                        <PhoneCall className="h-3.5 w-3.5" /> SIP Dialer
                    </button>
                </div>

                <button
                    type="button"
                    onClick={openAddModal}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:border-purple-300 dark:hover:border-purple-600 hover:bg-purple-50/50 dark:hover:bg-purple-950/30 text-neutral-700 dark:text-neutral-300 px-3 py-1.5 text-xs font-medium transition cursor-pointer"
                >
                    <Plus className="h-3.5 w-3.5" /> + Connect SIP Extension
                </button>
            </div>

            {/* ADD / EDIT SIP ACCOUNT MODAL */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-900/60 backdrop-blur-xs">
                    <div className="relative w-full max-w-lg max-h-[92vh] flex flex-col bg-white dark:bg-neutral-900 rounded-2xl shadow-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 shrink-0">
                            <div className="flex items-center gap-2">
                                <div className="p-1.5 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
                                    <PhoneCall className="h-4 w-4" />
                                </div>
                                <h3 className="font-bold text-sm text-neutral-900 dark:text-neutral-100">
                                    {editingAccount ? 'Edit SIP Extension' : 'Connect New SIP Extension'}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-lg cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
                            {/* Line / Dialer Type */}
                            <div>
                                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                    Dialer Line Type *
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDialerType('regular');
                                            if (!displayName || displayName.includes('WhatsApp') || displayName.includes('Messenger') || displayName.includes('Facebook')) {
                                                setDisplayName('Office IP-PBX Line');
                                            }
                                            setSipServer('');
                                            setWebsocketUrl('');
                                        }}
                                        className={`flex items-center justify-center gap-1 py-2 px-2 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
                                            dialerType === 'regular'
                                                ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 text-purple-700 dark:text-purple-300 ring-2 ring-purple-500/20'
                                                : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                                        }`}
                                    >
                                        <PhoneCall className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                                        Standard SIP PBX
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDialerType('whatsapp');
                                            if (!displayName || displayName.includes('Office') || displayName.includes('Messenger')) {
                                                setDisplayName('WhatsApp SIP Line');
                                            }
                                            setSipServer('2sc-wa.bdpbx.com');
                                            setWebsocketUrl('wss://cb.softcents.com/sip-ws');
                                        }}
                                        className={`flex items-center justify-center gap-1 py-2 px-2 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
                                            dialerType === 'whatsapp'
                                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                                                : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                                        }`}
                                    >
                                        <MessageSquare className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                        WhatsApp Line
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDialerType('messenger');
                                            setSipServer('2sc-page.bdpbx.com');
                                            setWebsocketUrl('wss://cb.softcents.com/sip-ws');
                                            if (!displayName || displayName.includes('WhatsApp') || displayName.includes('Standard') || displayName.includes('Office')) {
                                                setDisplayName('Facebook Messenger Line');
                                            }
                                        }}
                                        className={`flex items-center justify-center gap-1 py-2 px-2 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
                                            dialerType === 'messenger'
                                                ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20'
                                                : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                                        }`}
                                    >
                                        <MessageCircle className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                        Messenger Line
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                    Display Name / Line Title *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={displayName}
                                    onChange={(e) => setDisplayName(e.target.value)}
                                    placeholder="e.g. SoftCents Support - Ext 101"
                                    className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-neutral-900 dark:text-neutral-100 focus:ring-purple-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                        Extension / User *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={extension}
                                        onChange={(e) => setExtension(e.target.value)}
                                        placeholder="e.g. 101"
                                        className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-neutral-900 dark:text-neutral-100 focus:ring-purple-500 font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                        SIP Password / Secret {editingAccount ? '' : '*'}
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            required={!editingAccount}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Enter extension secret"
                                            className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 pl-3 pr-8 py-2 text-neutral-900 dark:text-neutral-100 focus:ring-purple-500 font-mono"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(v => !v)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
                                            title={showPassword ? 'Hide password' : 'Show password'}
                                        >
                                            {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                                <div className="col-span-2">
                                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                        SIP Domain / Server *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={sipServer}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setSipServer(val);
                                            if (val === '2sc.bdpbx.com' && (!websocketUrl || websocketUrl.includes('cb.softcents.com/sip-ws'))) {
                                                setWebsocketUrl('wss://2sc.bdpbx.com:7443');
                                            } else if ((val === '2sc-wa.bdpbx.com' || val === '2sc-page.bdpbx.com') && (!websocketUrl || websocketUrl.includes(':7443'))) {
                                                setWebsocketUrl('wss://cb.softcents.com/sip-ws');
                                            }
                                        }}
                                        placeholder="e.g. pbx.yourcompany.com or 103.xxx.xxx.xxx"
                                        className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-neutral-900 dark:text-neutral-100 focus:ring-purple-500 font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                        Port
                                    </label>
                                    <input
                                        type="number"
                                        value={port}
                                        onChange={(e) => setPort(e.target.value)}
                                        className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-neutral-900 dark:text-neutral-100 focus:ring-purple-500 font-mono"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                    WebRTC WebSocket URL (Required for Browser Web Calling)
                                </label>
                                <input
                                    type="text"
                                    value={websocketUrl}
                                    onChange={(e) => setWebsocketUrl(e.target.value)}
                                    placeholder="Auto-proxy if blank (or wss://pbx.yourcompany.com:8089/ws)"
                                    className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-neutral-900 dark:text-neutral-100 focus:ring-purple-500 font-mono"
                                />
                                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1">
                                    Leave blank to auto-connect through SoftCents Secure SSL Proxy (works with any Asterisk, FreePBX, 3CX, FusionPBX), or provide your direct PBX WebRTC WSS endpoint.
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                        Caller ID (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={callerId}
                                        onChange={(e) => setCallerId(e.target.value)}
                                        placeholder="+8809638123456"
                                        className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-neutral-900 dark:text-neutral-100 focus:ring-purple-500 font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                        Transport
                                    </label>
                                    <select
                                        value={transport}
                                        onChange={(e) => setTransport(e.target.value)}
                                        className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 py-2 px-3 text-neutral-900 dark:text-neutral-100 focus:ring-purple-500 font-mono"
                                    >
                                        <option value="wss">WSS (WebRTC Secure)</option>
                                        <option value="udp">UDP (Standard SIP)</option>
                                        <option value="tcp">TCP</option>
                                        <option value="tls">TLS</option>
                                    </select>
                                </div>
                            </div>

                            {/* Assigned Team Member */}
                            <div>
                                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                    Assigned Team Member (Agent Extension)
                                </label>
                                <div className="relative">
                                    <select
                                        value={assignedUserId}
                                        onChange={(e) => setAssignedUserId(e.target.value)}
                                        className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 py-2 px-3 text-neutral-900 dark:text-neutral-100 focus:ring-purple-500"
                                    >
                                        <option value="">Shared (All Team Members / Workspace Default)</option>
                                        {teamMembers.map(member => (
                                            <option key={member.id} value={String(member.id)}>
                                                {member.name} ({member.email})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                                    When this team member logs into CRM, their web dialer will automatically bind to this extension.
                                </p>
                            </div>

                            {/* Linked Facebook Page (Messenger only) */}
                            {dialerType === 'messenger' && messengerAccounts.length > 0 && (
                                <div>
                                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                        Linked Facebook Page (Messenger)
                                    </label>
                                    <select
                                        value={linkedPageId}
                                        onChange={(e) => setLinkedPageId(e.target.value)}
                                        className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 py-2 px-3 text-neutral-900 dark:text-neutral-100 focus:ring-blue-500"
                                    >
                                        <option value="">Any / General Facebook Page</option>
                                        {messengerAccounts.map(page => (
                                            <option key={page.id} value={String(page.phone_number_id || page.id)}>
                                                {page.display_name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Chatbot mapping */}
                            {chatbots.length > 0 && (
                                <div>
                                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                        Linked AI Voice Assistant / Chatbot (Optional)
                                    </label>
                                    <select
                                        value={selectedChatbotId}
                                        onChange={(e) => setSelectedChatbotId(e.target.value)}
                                        className="w-full text-xs rounded-lg border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 py-2 px-3 text-neutral-900 dark:text-neutral-100 focus:ring-purple-500"
                                    >
                                        <option value="">None (Agent Manual Calling)</option>
                                        {chatbots.map(b => (
                                            <option key={b.id} value={b.id}>
                                                {b.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="rounded-lg border border-neutral-300 dark:border-neutral-700 px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="rounded-lg bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-semibold px-4 py-1.5 transition"
                                >
                                    {submitting ? 'Saving...' : (editingAccount ? 'Update Extension' : 'Connect Extension')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
