import React, { useState } from 'react';
import { Head, useForm, router } from '@inertiajs/react';
import ClientLayout from '@/Layouts/ClientLayout';
import { Calendar as CalendarIcon, Clock, Send, CheckCircle2, XCircle, Edit, RefreshCw } from 'lucide-react';

export default function FollowupCalendarIndex({ reminders }) {
    const [selectedReminder, setSelectedReminder] = useState(null);
    const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);

    const editForm = useForm({
        scheduled_at: '',
        status: 'pending',
        notes: '',
        message_template: '',
    });

    const openReschedule = (r) => {
        setSelectedReminder(r);
        editForm.setData({
            scheduled_at: r.scheduled_at ? r.scheduled_at.replace(' ', 'T').substring(0, 16) : '',
            status: r.status,
            notes: r.notes || '',
            message_template: r.message_template || '',
        });
        setIsRescheduleOpen(true);
    };

    const handleSave = (e) => {
        e.preventDefault();
        router.put(route('client.sales.calendar.reminders.update', selectedReminder.id), editForm.data, {
            onSuccess: () => setIsRescheduleOpen(false),
        });
    };

    const handleExecuteNow = (rId) => {
        if (confirm('Send follow-up reminder message now?')) {
            router.post(route('client.sales.calendar.reminders.execute', rId));
        }
    };

    return (
        <ClientLayout>
            <Head title="Follow-up Reminder Calendar - AI Sales Hub" />

            <div className="max-w-7xl mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                            Follow-up Reminder Calendar
                        </h1>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            Purchase-date-driven reminders, automated notifications, and scheduled sales re-engagements.
                        </p>
                    </div>
                </div>

                <div className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 overflow-hidden">
                    <div className="divide-y divide-gray-100 dark:divide-gray-800">
                        {reminders.data.length === 0 ? (
                            <div className="p-8 text-center text-sm text-gray-500">
                                No follow-up reminders scheduled yet.
                            </div>
                        ) : (
                            reminders.data.map((r) => (
                                <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-gray-50/70 dark:hover:bg-gray-800/50">
                                    <div className="space-y-1 max-w-2xl">
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold text-sm text-gray-900 dark:text-white">
                                                {r.lead?.name || 'Prospect'}
                                            </span>
                                            <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ${
                                                r.status === 'pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' :
                                                r.status === 'completed' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' :
                                                r.status === 'overdue' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' :
                                                'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                                            }`}>
                                                {r.status}
                                            </span>
                                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                                {r.channel || 'chat'}
                                            </span>
                                        </div>

                                        <p className="text-xs text-gray-600 dark:text-gray-300 italic">
                                            "{r.message_template}"
                                        </p>

                                        <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                                            <span>Scheduled: <strong>{r.scheduled_at}</strong></span>
                                            {r.expected_purchase_date && (
                                                <span className="text-indigo-600 font-semibold">• Purchase Date: {r.expected_purchase_date}</span>
                                            )}
                                            {r.notes && <span>• Note: {r.notes}</span>}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        {r.status === 'pending' && (
                                            <button
                                                onClick={() => handleExecuteNow(r.id)}
                                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500"
                                            >
                                                <Send className="h-3 w-3" /> Send Now
                                            </button>
                                        )}
                                        <button
                                            onClick={() => openReschedule(r)}
                                            className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
                                        >
                                            <Edit className="h-3 w-3" /> Edit
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Edit / Reschedule Modal */}
            {isRescheduleOpen && selectedReminder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900">
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Edit Reminder</h2>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Scheduled Date & Time</label>
                                <input
                                    type="datetime-local"
                                    required
                                    value={editForm.data.scheduled_at}
                                    onChange={(e) => editForm.setData('scheduled_at', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Status</label>
                                <select
                                    value={editForm.data.status}
                                    onChange={(e) => editForm.setData('status', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                >
                                    <option value="pending">Pending</option>
                                    <option value="completed">Completed</option>
                                    <option value="cancelled">Cancelled</option>
                                    <option value="overdue">Overdue</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Reminder Message</label>
                                <textarea
                                    rows="3"
                                    value={editForm.data.message_template}
                                    onChange={(e) => editForm.setData('message_template', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Notes</label>
                                <input
                                    type="text"
                                    value={editForm.data.notes}
                                    onChange={(e) => editForm.setData('notes', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setIsRescheduleOpen(false)}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                                >
                                    Update Reminder
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </ClientLayout>
    );
}
