import React, { useState } from 'react';
import { Head, useForm, router } from '@inertiajs/react';
import ClientLayout from '@/Layouts/ClientLayout';
import { FileText, Plus, CheckCircle, Clock, XCircle, DollarSign, Send, Eye } from 'lucide-react';

export default function CustomRequirementsIndex({ requirements, currentStatus }) {
    const [selectedReq, setSelectedReq] = useState(null);
    const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
    const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);

    // Review Form
    const reviewForm = useForm({
        status: 'under_review',
        review_notes: '',
    });

    // Quotation Form
    const [items, setItems] = useState([
        { description: 'Custom Feature Development / Integration', qty: 1, unit_price: 15000 },
    ]);
    const quoteForm = useForm({
        currency: 'BDT',
        validity_date: '',
        notes: '',
    });

    const openReview = (req) => {
        setSelectedReq(req);
        reviewForm.setData({
            status: req.status,
            review_notes: req.review_notes || '',
        });
        setIsReviewModalOpen(true);
    };

    const handleSaveReview = (e) => {
        e.preventDefault();
        router.put(route('client.sales.custom-requirements.update-status', selectedReq.id), reviewForm.data, {
            onSuccess: () => setIsReviewModalOpen(false),
        });
    };

    const openQuote = (req) => {
        setSelectedReq(req);
        setItems([{ description: req.title || 'Custom Engineering Specification', qty: 1, unit_price: req.budget ? parseFloat(req.budget) || 10000 : 10000 }]);
        setIsQuoteModalOpen(true);
    };

    const handleAddItem = () => {
        setItems([...items, { description: '', qty: 1, unit_price: 0 }]);
    };

    const handleUpdateItem = (idx, field, val) => {
        const next = [...items];
        next[idx][field] = val;
        setItems(next);
    };

    const handleRemoveItem = (idx) => {
        setItems(items.filter((_, i) => i !== idx));
    };

    const handleSaveQuote = (e) => {
        e.preventDefault();
        router.post(route('client.sales.custom-requirements.quotations.store', selectedReq.id), {
            ...quoteForm.data,
            items: items,
        }, {
            onSuccess: () => setIsQuoteModalOpen(false),
        });
    };

    const subtotal = items.reduce((acc, it) => acc + (parseFloat(it.qty) || 0) * (parseFloat(it.unit_price) || 0), 0);

    return (
        <ClientLayout>
            <Head title="Custom Requirements & Quotations - AI Sales Hub" />

            <div className="max-w-7xl mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                            Custom Requirements & Quotation Desk
                        </h1>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            Unlisted feature requests and custom software inquiries flagged by the AI Sales Agent for technical review.
                        </p>
                    </div>
                </div>

                {/* Status Filter */}
                <div className="flex gap-2 border-b border-gray-200 dark:border-gray-800 pb-2">
                    {[
                        { label: 'All', val: '' },
                        { label: 'Pending Review', val: 'pending_technical_review' },
                        { label: 'Under Review', val: 'under_review' },
                        { label: 'Quotation Prepared', val: 'quotation_prepared' },
                        { label: 'Approved', val: 'approved' },
                    ].map(st => (
                        <button
                            key={st.val}
                            onClick={() => router.get(route('client.sales.custom-requirements.index', st.val ? { status: st.val } : {}))}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                                (currentStatus || '') === st.val
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-white text-gray-700 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-300'
                            }`}
                        >
                            {st.label}
                        </button>
                    ))}
                </div>

                {/* Requirements Table */}
                <div className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 overflow-hidden">
                    <div className="divide-y divide-gray-100 dark:divide-gray-800">
                        {requirements.data.length === 0 ? (
                            <div className="p-8 text-center text-sm text-gray-500">
                                No custom requirements found.
                            </div>
                        ) : (
                            requirements.data.map((req) => (
                                <div key={req.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-gray-50/70 dark:hover:bg-gray-800/50">
                                    <div className="space-y-1.5 max-w-2xl">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-base text-gray-900 dark:text-white">
                                                {req.title}
                                            </span>
                                            <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ${
                                                req.status === 'pending_technical_review' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' :
                                                req.status === 'quotation_prepared' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300' :
                                                req.status === 'approved' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' :
                                                'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                                            }`}>
                                                {req.status}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-600 dark:text-gray-300 whitespace-pre-wrap line-clamp-3">
                                            {req.technical_details}
                                        </p>
                                        <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                                            <span>Prospect: {req.lead?.name || req.contact?.full_name || 'N/A'}</span>
                                            {req.budget && <span>• Budget: {req.budget}</span>}
                                            {req.expected_delivery_date && <span>• Target: {req.expected_delivery_date}</span>}
                                            {req.quotations?.length > 0 && (
                                                <span className="text-indigo-600 font-semibold">• {req.quotations.length} Quotation(s)</span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            onClick={() => openReview(req)}
                                            className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
                                        >
                                            <Clock className="h-3.5 w-3.5" /> Technical Review
                                        </button>
                                        <button
                                            onClick={() => openQuote(req)}
                                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500"
                                        >
                                            <DollarSign className="h-3.5 w-3.5" /> Prepare Quote
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Review Modal */}
            {isReviewModalOpen && selectedReq && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900">
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Technical Review</h2>
                        <p className="text-xs text-gray-500 mb-4">{selectedReq.title}</p>
                        <form onSubmit={handleSaveReview} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Status</label>
                                <select
                                    value={reviewForm.data.status}
                                    onChange={(e) => reviewForm.setData('status', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                >
                                    <option value="pending_technical_review">Pending Review</option>
                                    <option value="under_review">Under Review</option>
                                    <option value="quotation_prepared">Quotation Prepared</option>
                                    <option value="approved">Approved</option>
                                    <option value="rejected">Rejected / Unfeasible</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Review Notes / Feasibility Comments</label>
                                <textarea
                                    rows="3"
                                    value={reviewForm.data.review_notes}
                                    onChange={(e) => reviewForm.setData('review_notes', e.target.value)}
                                    placeholder="e.g. Technical feasibility confirmed. Requires 3 days custom integration."
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setIsReviewModalOpen(false)}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                                >
                                    Update Review
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Quotation Modal */}
            {isQuoteModalOpen && selectedReq && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900 max-h-[90vh] overflow-y-auto">
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-1">Create Custom Quotation</h2>
                        <p className="text-xs text-gray-500 mb-4">Prospect: {selectedReq.lead?.name}</p>

                        <form onSubmit={handleSaveQuote} className="space-y-4">
                            <div className="space-y-3">
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">Quotation Line Items</label>
                                {items.map((it, idx) => (
                                    <div key={idx} className="flex gap-2 items-center">
                                        <input
                                            type="text"
                                            required
                                            value={it.description}
                                            onChange={(e) => handleUpdateItem(idx, 'description', e.target.value)}
                                            placeholder="Item description"
                                            className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                        />
                                        <input
                                            type="number"
                                            min="1"
                                            value={it.qty}
                                            onChange={(e) => handleUpdateItem(idx, 'qty', e.target.value)}
                                            className="w-16 rounded-lg border border-gray-300 px-2 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                        />
                                        <input
                                            type="number"
                                            min="0"
                                            value={it.unit_price}
                                            onChange={(e) => handleUpdateItem(idx, 'unit_price', e.target.value)}
                                            className="w-24 rounded-lg border border-gray-300 px-2 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                        />
                                        <span className="text-xs font-mono font-bold w-20 text-right">
                                            {((parseFloat(it.qty) || 0) * (parseFloat(it.unit_price) || 0)).toLocaleString()}
                                        </span>
                                        {items.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveItem(idx)}
                                                className="text-rose-500 hover:text-rose-700 text-xs px-1"
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </div>
                                ))}
                                <button
                                    type="button"
                                    onClick={handleAddItem}
                                    className="text-xs text-indigo-600 hover:text-indigo-500 font-semibold"
                                >
                                    + Add Item
                                </button>
                            </div>

                            <div className="flex justify-between items-center bg-gray-50 p-3 rounded-lg dark:bg-gray-800">
                                <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Total Amount:</span>
                                <span className="text-lg font-bold text-gray-900 dark:text-white">
                                    {subtotal.toLocaleString()} {quoteForm.data.currency}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Validity Date</label>
                                    <input
                                        type="date"
                                        value={quoteForm.data.validity_date}
                                        onChange={(e) => quoteForm.setData('validity_date', e.target.value)}
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Currency</label>
                                    <input
                                        type="text"
                                        value={quoteForm.data.currency}
                                        onChange={(e) => quoteForm.setData('currency', e.target.value)}
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setIsQuoteModalOpen(false)}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                                >
                                    Issue Quotation
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </ClientLayout>
    );
}
