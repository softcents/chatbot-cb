import { Head, useForm, router, usePage } from '@inertiajs/react';
import ClientLayout from '@/Layouts/ClientLayout';
import EmptyState from '@/Components/EmptyState';
import { Plus, Bot, Trash2, Play, Settings, Send, X, BookOpen, Zap, MessageSquare, ChevronDown, Image, Upload } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import MarkdownLite from '@/Components/MarkdownLite';

const TONE_OPTIONS = ['professional', 'friendly', 'formal', 'casual'];

const TONE_COLORS = {
    professional: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    friendly: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300',
    formal: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
    casual: 'bg-pink-100 text-pink-700 dark:bg-pink-900/40 dark:text-pink-300',
};

function ToggleSwitch({ checked, onChange }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${checked ? 'bg-brand-600' : 'bg-neutral-200 dark:bg-neutral-700'}`}
        >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
        </button>
    );
}

function PlaygroundPanel({ chatbot }) {
    const { t } = useTranslation();
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const bottomRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, loading]);

    const send = async () => {
        if (!input.trim() || loading) return;
        const userMsg = { role: 'user', content: input };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setLoading(true);
        try {
            const res = await fetch(route('client.ai.chatbots.playground', chatbot.uuid), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: JSON.stringify({ message: userMsg.content, history: messages }),
            });
            const data = await res.json();
            setMessages(prev => [...prev, { role: 'assistant', content: data.reply ?? data.error ?? t('ai.playground_error') }]);
        } finally {
            setLoading(false);
        }
    };

    const handleKey = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
    };

    return (
        <div className="flex flex-col h-[28rem] bg-neutral-50 dark:bg-neutral-800/50 rounded-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900">
                <div className="w-2 h-2 rounded-full bg-green-500" />
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">{chatbot.name} — {t('ai.playground')}</span>
                {messages.length > 0 && (
                    <button onClick={() => setMessages([])} className="ml-auto text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition">{t('ai.clear')}</button>
                )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 && !loading && (
                    <div className="flex flex-col items-center justify-center h-full text-center space-y-2">
                        <MessageSquare className="h-8 w-8 text-neutral-300 dark:text-neutral-600" />
                        <p className="text-sm text-neutral-400 dark:text-neutral-500">{t('ai.playground_empty')}</p>
                    </div>
                )}
                {messages.map((m, i) => (
                    <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                        <div className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'}`}>
                            {m.role === 'user' ? 'U' : <Bot className="h-3.5 w-3.5" />}
                        </div>
                        <div className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${m.role === 'user' ? 'max-w-[75%] bg-brand-600 text-white rounded-tr-sm whitespace-pre-wrap break-words' : 'max-w-[85%] bg-white dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 shadow-sm rounded-tl-sm'}`}>
                            {m.role === 'user' ? m.content : <MarkdownLite content={m.content} />}
                        </div>
                    </div>
                ))}
                {loading && (
                    <div className="flex gap-2">
                        <div className="shrink-0 w-7 h-7 rounded-full bg-neutral-200 dark:bg-neutral-700 flex items-center justify-center">
                            <Bot className="h-3.5 w-3.5 text-neutral-500" />
                        </div>
                        <div className="bg-white dark:bg-neutral-700 rounded-2xl rounded-tl-sm px-4 py-2.5 shadow-sm flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-bounce [animation-delay:0ms]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-bounce [animation-delay:150ms]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-bounce [animation-delay:300ms]" />
                        </div>
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            <div className="p-3 border-t border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900">
                <div className="flex items-center gap-2 rounded-xl border border-neutral-200 dark:border-neutral-600 bg-neutral-50 dark:bg-neutral-800 px-3 py-1.5">
                    <input
                        type="text"
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={handleKey}
                        placeholder={t('ai.type_a_message')}
                        className="flex-1 bg-transparent text-sm outline-none text-neutral-900 dark:text-neutral-100 placeholder-neutral-400"
                    />
                    <button
                        onClick={send}
                        disabled={loading || !input.trim()}
                        className="shrink-0 w-7 h-7 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition"
                    >
                        <Send className="h-3.5 w-3.5 text-white" />
                    </button>
                </div>
            </div>
        </div>
    );
}

function ChatbotCard({ chatbot, knowledgeBases, channelAccounts = [] }) {
    const { t } = useTranslation();
    const [tab, setTab] = useState(null); // null | 'settings' | 'playground'
    const [uploadingImage, setUploadingImage] = useState(false);

    const { data, setData, put, processing, errors, recentlySuccessful } = useForm({
        name: chatbot.name,
        system_prompt: chatbot.system_prompt ?? '',
        tone: chatbot.tone ?? 'professional',
        max_context_chunks: chatbot.max_context_chunks ?? 5,
        fallback_reply: chatbot.fallback_reply ?? '',
        media_url: chatbot.media_url ?? '',
        media_trigger: chatbot.media_trigger ?? 'on_demand',
        ai_kb_id: chatbot.ai_kb_id ?? '',
        channels: chatbot.channels ?? [],
        enabled: chatbot.enabled,
    });

    useEffect(() => {
        setData({
            name: chatbot.name,
            system_prompt: chatbot.system_prompt ?? '',
            tone: chatbot.tone ?? 'professional',
            max_context_chunks: chatbot.max_context_chunks ?? 5,
            fallback_reply: chatbot.fallback_reply ?? '',
            media_url: chatbot.media_url ?? '',
            media_trigger: chatbot.media_trigger ?? 'on_demand',
            ai_kb_id: chatbot.ai_kb_id ?? '',
            channels: chatbot.channels ?? [],
            enabled: chatbot.enabled,
        });
    }, [chatbot]);

    const handleImageUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingImage(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('collection', 'chatbot-media');
            const res = await fetch(route('client.media.store'), {
                method: 'POST',
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: formData,
            });
            const json = await res.json();
            if (json.url) {
                setData('media_url', json.url);
            } else if (json.error) {
                alert(json.error);
            }
        } catch (err) {
            console.error('Image upload failed', err);
        } finally {
            setUploadingImage(false);
        }
    };

    const save = (e) => {
        e.preventDefault();
        put(route('client.ai.chatbots.update', chatbot.uuid), { preserveScroll: true });
    };

    const handleDelete = () => {
        if (confirm(t('ai.delete_chatbot_confirm', { name: chatbot.name }))) {
            router.delete(route('client.ai.chatbots.destroy', chatbot.uuid), { preserveScroll: true });
        }
    };

    const linkedKb = knowledgeBases.find(kb => kb.id == chatbot.ai_kb_id);

    const toggleTab = (t) => setTab(prev => prev === t ? null : t);

    return (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 overflow-hidden transition hover:shadow-sm">
            {/* Card Header */}
            <div className="flex items-center gap-3 px-5 py-4">
                <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-900/30 flex items-center justify-center shrink-0">
                    <Bot className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100 truncate">{chatbot.name}</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${chatbot.enabled ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400'}`}>
                            {chatbot.enabled ? t('common.active') : t('ai.disabled')}
                        </span>
                        {chatbot.tone && (
                            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${TONE_COLORS[chatbot.tone] ?? 'bg-neutral-100 text-neutral-500'}`}>
                                {t(`ai.tone_${chatbot.tone}`)}
                            </span>
                        )}
                        {channelAccounts
                            .filter(ch => (chatbot.channels || []).map(Number).includes(Number(ch.id)))
                            .map(ch => (
                                <span key={ch.id} className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                                    <span>{ch.display_name}</span>
                                    <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                                        ch.channel === 'whatsapp' && ch.provider === 'baileys'
                                            ? 'bg-emerald-200 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'
                                            : 'bg-blue-200 text-blue-800 dark:bg-blue-800 dark:text-blue-200'
                                    }`}>
                                        {ch.channel === 'whatsapp' ? (ch.provider === 'baileys' ? 'QR' : 'Cloud API') : ch.channel}
                                    </span>
                                </span>
                            ))}
                        {chatbot.media_url && (
                            <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                                <Image className="h-3 w-3" /> ফটো যুক্ত আছে
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                        {linkedKb ? (
                            <span className="flex items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400">
                                <BookOpen className="h-3 w-3" /> {linkedKb.name}
                            </span>
                        ) : (
                            <span className="text-xs text-neutral-400 dark:text-neutral-500 italic">{t('ai.no_knowledge_base')}</span>
                        )}
                        {chatbot.system_prompt && (
                            <span className="text-xs text-neutral-400 dark:text-neutral-500 truncate max-w-[180px]">"{chatbot.system_prompt}"</span>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <button
                        onClick={() => toggleTab('playground')}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${tab === 'playground' ? 'bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400' : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-700 dark:hover:text-neutral-300'}`}
                    >
                        <Play className="h-3.5 w-3.5" /> {t('ai.test')}
                    </button>
                    <button
                        onClick={() => toggleTab('settings')}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${tab === 'settings' ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300' : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-700 dark:hover:text-neutral-300'}`}
                    >
                        <Settings className="h-3.5 w-3.5" /> {t('ai.configure')}
                    </button>
                    <button onClick={handleDelete} className="rounded-lg p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition">
                        <Trash2 className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>

            {/* Expandable Panels */}
            {tab === 'playground' && (
                <div className="border-t border-neutral-100 dark:border-neutral-800 px-5 pb-5 pt-4">
                    <PlaygroundPanel chatbot={chatbot} />
                </div>
            )}

            {tab === 'settings' && (
                <div className="border-t border-neutral-100 dark:border-neutral-800 px-5 pb-5 pt-4">
                    <form onSubmit={save} className="space-y-4">
                        <div className="grid sm:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">{t('common.name')}</label>
                                <input
                                    type="text"
                                    value={data.name}
                                    onChange={e => setData('name', e.target.value)}
                                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition"
                                />
                                {errors.name && <p className="text-xs text-red-500 font-medium">{errors.name}</p>}
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">{t('ai.tone')}</label>
                                <select
                                    value={data.tone}
                                    onChange={e => setData('tone', e.target.value)}
                                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition"
                                >
                                    {TONE_OPTIONS.map(tone => <option key={tone} value={tone}>{t(`ai.tone_${tone}`)}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">{t('ai.knowledge_base')}</label>
                            <select
                                value={data.ai_kb_id}
                                onChange={e => setData('ai_kb_id', e.target.value)}
                                className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition"
                            >
                                <option value="">{t('ai.none')}</option>
                                {knowledgeBases.map(kb => <option key={kb.id} value={kb.id}>{kb.name}</option>)}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">{t('ai.system_prompt')}</label>
                                <span className="text-[11px] text-neutral-400 font-mono">{(data.system_prompt || '').length} অক্ষর (Characters)</span>
                            </div>
                            <textarea
                                value={data.system_prompt}
                                onChange={e => setData('system_prompt', e.target.value)}
                                rows={8}
                                placeholder={t('ai.system_prompt_placeholder')}
                                className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-xs font-mono leading-relaxed text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition"
                            />
                            {errors.system_prompt && <p className="text-xs text-red-500 font-medium">{errors.system_prompt}</p>}
                        </div>

                        {channelAccounts.length > 0 && (
                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">
                                    কোন কোন পেজ বা চ্যানেলে এই বট কাজ করবে (Assigned Channels)
                                </label>
                                <div className="grid sm:grid-cols-2 gap-2">
                                    {channelAccounts.map(ch => {
                                        const isChecked = (data.channels || []).map(Number).includes(Number(ch.id));
                                        return (
                                            <label
                                                key={ch.id}
                                                className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                                                    isChecked
                                                        ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20 text-brand-900 dark:text-brand-100 font-medium'
                                                        : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={e => {
                                                        const id = Number(ch.id);
                                                        const current = (data.channels || []).map(Number);
                                                        const updated = e.target.checked
                                                            ? [...current, id]
                                                            : current.filter(x => x !== id);
                                                        setData('channels', updated);
                                                    }}
                                                    className="rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <span className="font-semibold block truncate">{ch.display_name}</span>
                                                    <span className="text-[10px] text-neutral-400">
                                                        {ch.channel === 'whatsapp'
                                                            ? (ch.provider === 'baileys' ? 'WhatsApp QR (Node.js)' : 'WhatsApp Cloud API (Meta)')
                                                            : `${ch.channel} (${ch.provider})`}
                                                    </span>
                                                </div>
                                            </label>
                                        );
                                    })}
                                </div>
                                {errors.channels && <p className="text-xs text-red-500 font-medium">{errors.channels}</p>}
                            </div>
                        )}

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">{t('ai.fallback_reply')}</label>
                            <textarea
                                value={data.fallback_reply}
                                onChange={e => setData('fallback_reply', e.target.value)}
                                rows={3}
                                placeholder={t('ai.fallback_reply_placeholder')}
                                className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition"
                            />
                            {errors.fallback_reply && <p className="text-xs text-red-500 font-medium">{errors.fallback_reply}</p>}
                            <p className="text-xs text-neutral-400 dark:text-neutral-500">{t('ai.fallback_reply_hint')}</p>
                        </div>

                        {/* Image / Photo Attachment */}
                        <div className="space-y-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50/70 dark:bg-neutral-800/40 p-3.5">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wide flex items-center gap-1.5">
                                    <Image className="h-4 w-4 text-brand-500" />
                                    ছবি / ফটো সংযুক্ত করুন (Attached Photo / Brochure)
                                </label>
                                {data.media_url && (
                                    <button
                                        type="button"
                                        onClick={() => setData('media_url', '')}
                                        className="text-xs text-red-500 hover:text-red-700 font-medium transition"
                                    >
                                        ছবি মুছে ফেলুন
                                    </button>
                                )}
                            </div>

                            {data.media_url ? (
                                <div className="flex items-start gap-3 p-2.5 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                                    <img src={data.media_url} alt="Attached" className="h-20 w-20 object-cover rounded-lg border border-neutral-200 dark:border-neutral-700 shadow-sm" />
                                    <div className="flex-1 min-w-0 space-y-1.5">
                                        <p className="text-xs font-medium text-neutral-800 dark:text-neutral-200 truncate">{data.media_url}</p>
                                        <div className="space-y-1">
                                            <label className="text-[11px] text-neutral-500 block font-medium">কখন এই ছবি কাস্টমারকে পাঠানো হবে:</label>
                                            <select
                                                value={data.media_trigger}
                                                onChange={e => setData('media_trigger', e.target.value)}
                                                className="w-full rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 px-2.5 py-1 text-xs text-neutral-900 dark:text-neutral-100"
                                            >
                                                <option value="on_demand">যখন কাস্টমার ছবি, দাম, প্যাকেজ বা ক্যাটালগ দেখতে চাইবে (Recommended)</option>
                                                <option value="welcome">কাস্টমার প্রথমবার মেসেজ দিলে ছবির সাথে উত্তর দিবে</option>
                                                <option value="always">প্রতিটি উত্তরের সাথেই এই ছবি পাঠাবে</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            value={data.media_url}
                                            onChange={e => setData('media_url', e.target.value)}
                                            placeholder="ছবির সরাসরি লিংক পেস্ট করুন (https://...jpg)"
                                            className="flex-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100"
                                        />
                                        <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50">
                                            <Upload className="h-3.5 w-3.5" />
                                            {uploadingImage ? 'আপলোড হচ্ছে...' : 'কম্পিউটার থেকে ছবি আপলোড'}
                                            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" disabled={uploadingImage} />
                                        </label>
                                    </div>
                                    <p className="text-[11px] text-neutral-400">
                                        এখানে আপনার প্রতিষ্ঠানের প্রোডাক্ট, মূল্যতালিকা, ব্যানার বা ক্যাটালগের ছবি আপলোড করে দিতে পারেন।
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="flex items-center gap-6">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">{t('ai.max_context_chunks')}</label>
                                <input
                                    type="number"
                                    min={1}
                                    max={20}
                                    value={data.max_context_chunks}
                                    onChange={e => setData('max_context_chunks', Number(e.target.value))}
                                    className="w-20 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition"
                                />
                            </div>
                            <div className="flex items-center gap-3 pt-5">
                                <ToggleSwitch checked={data.enabled} onChange={v => setData('enabled', v)} />
                                <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('common.active')}</span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                            <button
                                type="submit"
                                disabled={processing}
                                className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60 transition shadow-sm"
                            >
                                {processing ? t('ai.saving') : t('ai.save_changes')}
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab(null)}
                                className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2 text-sm text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition"
                            >
                                {t('common.cancel')}
                            </button>

                            {recentlySuccessful && (
                                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5 animate-pulse">
                                    ✓ সফলভাবে সংরক্ষিত হয়েছে! (Saved successfully)
                                </span>
                            )}
                            {Object.keys(errors).length > 0 && (
                                <span className="text-xs text-red-500 font-medium">
                                    ⚠️ সেভ করা যায়নি: {Object.values(errors)[0]}
                                </span>
                            )}
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

export default function AiChatbotsIndex({ chatbots, knowledgeBases, channelAccounts = [] }) {
    const { t } = useTranslation();
    const { props } = usePage();
    const flash = props.flash ?? {};
    const [showCreate, setShowCreate] = useState(false);

    const { data, setData, post, processing, reset, errors } = useForm({ name: '' });

    const handleCreate = (e) => {
        e.preventDefault();
        post(route('client.ai.chatbots.store'), { onSuccess: () => { reset(); setShowCreate(false); } });
    };

    return (
        <ClientLayout title={t('ai.chatbots_title')}>
            <Head title={`${t('ai.chatbots_title')} · AI`} />
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">{t('ai.chatbots_heading')}</h2>
                        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">{t('ai.chatbots_subtitle')}</p>
                    </div>
                    {(
                        <button
                            onClick={() => setShowCreate(true)}
                            className="flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 transition shadow-sm"
                        >
                            <Plus className="h-4 w-4" /> {t('ai.new_chatbot')}
                        </button>
                    )}
                </div>

                {/* Stats bar */}
                {chatbots.length > 0 && (
                    <div className="grid grid-cols-3 gap-3">
                        {[
                            { label: t('ai.stat_total_bots'), value: chatbots.length, icon: Bot, color: 'text-brand-600 dark:text-brand-400', bg: 'bg-brand-50 dark:bg-brand-900/20' },
                            { label: t('common.active'), value: chatbots.filter(c => c.enabled).length, icon: Zap, color: 'text-green-600 dark:text-green-400', bg: 'bg-green-50 dark:bg-green-900/20' },
                            { label: t('ai.stat_with_kb'), value: chatbots.filter(c => c.ai_kb_id).length, icon: BookOpen, color: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-50 dark:bg-purple-900/20' },
                        ].map(stat => (
                            <div key={stat.label} className="rounded-xl border border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 flex items-center gap-3">
                                <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center shrink-0`}>
                                    <stat.icon className={`h-4.5 w-4.5 ${stat.color}`} />
                                </div>
                                <div>
                                    <p className="text-xl font-bold text-neutral-900 dark:text-neutral-100 leading-none">{stat.value}</p>
                                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{stat.label}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {flash.success && (
                    <div className="flex items-center gap-2 rounded-xl bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 px-4 py-3 text-sm">
                        <div className="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0" />
                        {flash.success}
                    </div>
                )}

                {/* Chatbot list */}
                <div className="space-y-3">
                    {chatbots.map(cb => (
                        <ChatbotCard key={cb.id} chatbot={cb} knowledgeBases={knowledgeBases} channelAccounts={channelAccounts} />
                    ))}
                    {chatbots.length === 0 && (
                        <EmptyState
                            icon={<Bot className="h-8 w-8" />}
                            title={t('ai.chatbots_empty_title')}
                            description={t('ai.chatbots_empty_description')}
                            action={{ label: t('ai.new_chatbot'), onClick: () => setShowCreate(true) }}
                        />
                    )}
                </div>
            </div>

            {/* Create modal */}
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
                    <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-neutral-100 dark:border-neutral-800">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-brand-50 dark:bg-brand-900/30 flex items-center justify-center">
                                    <Bot className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                                </div>
                                <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">{t('ai.new_chatbot')}</h3>
                            </div>
                            <button onClick={() => setShowCreate(false)} className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800">
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreate} className="px-6 py-5 space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('ai.chatbot_name')}</label>
                                <input
                                    type="text"
                                    value={data.name}
                                    onChange={e => setData('name', e.target.value)}
                                    required
                                    autoFocus
                                    placeholder={t('ai.chatbot_name_placeholder')}
                                    className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-4 py-2.5 text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition"
                                />
                                {errors.name && <p className="text-xs text-red-500">{errors.name}</p>}
                            </div>

                            <p className="text-xs text-neutral-400 dark:text-neutral-500">{t('ai.chatbot_create_hint')}</p>

                            <div className="flex gap-2 pt-1">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="flex-1 rounded-xl bg-brand-600 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60 transition"
                                >
                                    {processing ? t('ai.creating') : t('ai.create_chatbot')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowCreate(false)}
                                    className="rounded-xl border border-neutral-200 dark:border-neutral-700 px-4 py-2.5 text-sm text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition"
                                >
                                    {t('common.cancel')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </ClientLayout>
    );
}
