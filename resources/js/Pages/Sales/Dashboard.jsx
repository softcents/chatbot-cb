import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import ClientLayout from '@/Layouts/ClientLayout';
import { 
    TrendingUp, Flame, Users, CheckCircle, Clock, AlertTriangle, 
    MessageSquare, Send, Sparkles, Calendar, ChevronRight, Package, ArrowUpRight
} from 'lucide-react';
import axios from 'axios';

export default function SalesDashboard({ metrics, categories, recent_leads, next_followups }) {
    const [query, setQuery] = useState('');
    const [asking, setAsking] = useState(false);
    const [aiAnswer, setAiAnswer] = useState(null);

    const handleAiQuery = async (e) => {
        e.preventDefault();
        if (!query.trim() || asking) return;
        setAsking(true);
        try {
            const res = await axios.post(route('client.sales.ai-query'), { query });
            setAiAnswer(res.data.answer);
        } catch (err) {
            setAiAnswer('Could not generate analytics report at this moment.');
        } finally {
            setAsking(false);
        }
    };

    return (
        <ClientLayout>
            <Head title="SoftCents AI Sales Hub - Dashboard" />

            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                                AI Sales Hub
                            </h1>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                                <Sparkles className="h-3 w-3" /> Live Sales Agent
                            </span>
                        </div>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            Omnichannel lead capture, consultative selling, priority routing & follow-up automation.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            href={route('client.sales.products.index')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                        >
                            <Package className="h-4 w-4" /> Product Catalog
                        </Link>
                        <Link
                            href={route('client.sales.calendar.index')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
                        >
                            <Calendar className="h-4 w-4" /> Follow-up Calendar
                        </Link>
                    </div>
                </div>

                {/* AI Natural Language CRM Query Box */}
                <div className="rounded-xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/70 via-purple-50/40 to-white p-5 shadow-sm dark:border-indigo-900/50 dark:from-indigo-950/30 dark:via-purple-950/20 dark:to-gray-900">
                    <form onSubmit={handleAiQuery} className="space-y-3">
                        <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900 dark:text-indigo-300">
                            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                            <span>Ask AI Sales Copilot</span>
                            <span className="text-xs font-normal text-indigo-600/70 dark:text-indigo-400/70">
                                (Natural language CRM reporting & insights)
                            </span>
                        </div>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="e.g. How many hot PBX leads arrived this week? Or show leads expecting to purchase soon."
                                className="flex-1 rounded-lg border border-indigo-200 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                            />
                            <button
                                type="submit"
                                disabled={asking}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50"
                            >
                                {asking ? 'Thinking...' : <><Send className="h-4 w-4" /> Ask</>}
                            </button>
                        </div>
                    </form>
                    {aiAnswer && (
                        <div className="mt-4 rounded-lg border border-indigo-100 bg-white/90 p-4 text-sm text-gray-800 shadow-sm dark:border-gray-800 dark:bg-gray-800/90 dark:text-gray-200 whitespace-pre-wrap">
                            {aiAnswer}
                        </div>
                    )}
                </div>

                {/* KPI Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Total Leads</span>
                            <Users className="h-4 w-4 text-gray-400" />
                        </div>
                        <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
                            {metrics.total_leads}
                        </div>
                    </div>

                    <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm dark:border-rose-900/40 dark:bg-rose-950/20">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">Hot Leads (80+)</span>
                            <Flame className="h-4 w-4 text-rose-600" />
                        </div>
                        <div className="mt-2 text-2xl font-bold text-rose-700 dark:text-rose-300">
                            {metrics.hot_leads}
                        </div>
                    </div>

                    <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm dark:border-amber-900/40 dark:bg-amber-950/20">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">Warm Leads</span>
                            <TrendingUp className="h-4 w-4 text-amber-600" />
                        </div>
                        <div className="mt-2 text-2xl font-bold text-amber-700 dark:text-amber-300">
                            {metrics.warm_leads}
                        </div>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm dark:border-emerald-900/40 dark:bg-emerald-950/20">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Won Leads</span>
                            <CheckCircle className="h-4 w-4 text-emerald-600" />
                        </div>
                        <div className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                            {metrics.won_leads} <span className="text-xs font-normal">({metrics.conversion_rate}%)</span>
                        </div>
                    </div>

                    <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-sm dark:border-blue-900/40 dark:bg-blue-950/20">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">Custom Review</span>
                            <Clock className="h-4 w-4 text-blue-600" />
                        </div>
                        <div className="mt-2 text-2xl font-bold text-blue-700 dark:text-blue-300">
                            {metrics.pending_custom_reviews}
                        </div>
                    </div>

                    <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-4 shadow-sm dark:border-purple-900/40 dark:bg-purple-950/20">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-purple-700 dark:text-purple-400">Followups (7d)</span>
                            <Calendar className="h-4 w-4 text-purple-600" />
                        </div>
                        <div className="mt-2 text-2xl font-bold text-purple-700 dark:text-purple-300">
                            {metrics.upcoming_reminders}
                        </div>
                    </div>
                </div>

                {/* Primary Sales Priorities Status */}
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
                    <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
                        Primary Sales Categories & Lead Inflow
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {categories.map((cat) => (
                            <div key={cat.id} className="rounded-lg border border-gray-100 bg-gray-50/80 p-4 dark:border-gray-800 dark:bg-gray-800/60">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                        Priority {cat.sales_priority}
                                    </span>
                                    <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-gray-600 shadow-xs dark:bg-gray-700 dark:text-gray-300">
                                        {cat.leads_count ?? 0} leads
                                    </span>
                                </div>
                                <h3 className="mt-2 font-bold text-gray-900 dark:text-white">{cat.name}</h3>
                                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                                    {cat.description || 'Enterprise solutions and consultation.'}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Split: Recent Leads & Upcoming Follow-ups */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Recent 10 Leads */}
                    <div className="lg:col-span-2 rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
                        <div className="flex items-center justify-between border-b border-gray-100 p-4 dark:border-gray-800">
                            <h2 className="font-semibold text-gray-900 dark:text-white">Recent Sales Inquiries</h2>
                            <Link href={route('client.leads.pipeline.index')} className="text-xs font-medium text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1">
                                View Pipeline <ArrowUpRight className="h-3 w-3" />
                            </Link>
                        </div>
                        <div className="divide-y divide-gray-100 dark:divide-gray-800 overflow-x-auto">
                            {recent_leads.length === 0 ? (
                                <div className="p-8 text-center text-sm text-gray-500">No leads captured yet.</div>
                            ) : (
                                recent_leads.map((l) => (
                                    <div key={l.id} className="p-4 flex items-center justify-between gap-4 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                                                    {l.name}
                                                </span>
                                                <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium ${
                                                    l.score_band === 'hot' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' :
                                                    l.score_band === 'warm' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' :
                                                    'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                                                }`}>
                                                    Score {l.score}
                                                </span>
                                                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                                    {l.lead_status}
                                                </span>
                                            </div>
                                            <div className="mt-1 flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                                                <span>Product: {l.product?.name || l.product_category?.name || 'General Inquiry'}</span>
                                                {l.phone && <span>• Phone: {l.phone}</span>}
                                                {l.expected_purchase_date && (
                                                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                                        • Purchase: {l.expected_purchase_date}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Upcoming Followups */}
                    <div className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
                        <div className="flex items-center justify-between border-b border-gray-100 p-4 dark:border-gray-800">
                            <h2 className="font-semibold text-gray-900 dark:text-white">Upcoming Follow-ups</h2>
                            <Link href={route('client.sales.calendar.index')} className="text-xs font-medium text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1">
                                Full Calendar <ArrowUpRight className="h-3 w-3" />
                            </Link>
                        </div>
                        <div className="divide-y divide-gray-100 dark:divide-gray-800">
                            {next_followups.length === 0 ? (
                                <div className="p-8 text-center text-sm text-gray-500">No scheduled reminders.</div>
                            ) : (
                                next_followups.map((r) => (
                                    <div key={r.id} className="p-4 space-y-1 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                                                {r.scheduled_at}
                                            </span>
                                            <span className="text-xs text-gray-400">
                                                {r.channel || 'chat'}
                                            </span>
                                        </div>
                                        <div className="font-medium text-sm text-gray-900 dark:text-white">
                                            {r.lead?.name}
                                        </div>
                                        <p className="text-xs text-gray-500 line-clamp-2">
                                            {r.message_template || 'Follow-up on purchase intention.'}
                                        </p>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </ClientLayout>
    );
}
