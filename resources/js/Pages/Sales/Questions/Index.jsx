import React, { useState } from 'react';
import { Head, useForm, router } from '@inertiajs/react';
import ClientLayout from '@/Layouts/ClientLayout';
import { HelpCircle, Plus, Edit, Trash2, ArrowUpDown, Check, X } from 'lucide-react';

export default function RequirementQuestionsIndex({ categories }) {
    const [selectedCategoryId, setSelectedCategoryId] = useState(categories[0]?.id || null);
    const [editingQuestion, setEditingQuestion] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    const questionForm = useForm({
        category_id: categories[0]?.id || '',
        product_id: '',
        field_key: '',
        question_text: '',
        field_type: 'text',
        is_mandatory: false,
        sort_order: 1,
    });

    const activeCategory = categories.find(c => c.id === selectedCategoryId) || categories[0];

    const openCreateModal = () => {
        setEditingQuestion(null);
        questionForm.reset();
        questionForm.setData({
            category_id: activeCategory ? activeCategory.id : '',
            product_id: '',
            field_key: '',
            question_text: '',
            field_type: 'text',
            is_mandatory: false,
            sort_order: (activeCategory?.questions?.length || 0) + 1,
        });
        setIsModalOpen(true);
    };

    const openEditModal = (q) => {
        setEditingQuestion(q);
        questionForm.setData({
            category_id: q.category_id,
            product_id: q.product_id || '',
            field_key: q.field_key,
            question_text: q.question_text,
            field_type: q.field_type,
            is_mandatory: Boolean(q.is_mandatory),
            sort_order: q.sort_order,
        });
        setIsModalOpen(true);
    };

    const handleSave = (e) => {
        e.preventDefault();
        if (editingQuestion) {
            router.put(route('client.sales.questions.update', editingQuestion.id), questionForm.data, {
                onSuccess: () => setIsModalOpen(false),
            });
        } else {
            router.post(route('client.sales.questions.store'), questionForm.data, {
                onSuccess: () => setIsModalOpen(false),
            });
        }
    };

    const handleDelete = (qId) => {
        if (confirm('Delete this dynamic requirement question?')) {
            router.delete(route('client.sales.questions.destroy', qId));
        }
    };

    return (
        <ClientLayout>
            <Head title="Dynamic Requirement Questions - AI Sales Hub" />

            <div className="max-w-7xl mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                            Dynamic Requirement Question Builder
                        </h1>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            Configure questions the AI Sales Agent asks naturally to qualify leads and gather specifications.
                        </p>
                    </div>

                    <button
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
                    >
                        <Plus className="h-4 w-4" /> Add Question
                    </button>
                </div>

                {/* Category Tabs */}
                <div className="flex gap-2 border-b border-gray-200 dark:border-gray-800 pb-2 overflow-x-auto">
                    {categories.map((cat) => (
                        <button
                            key={cat.id}
                            onClick={() => setSelectedCategoryId(cat.id)}
                            className={`px-4 py-2 text-sm font-semibold rounded-lg whitespace-nowrap transition-colors ${
                                selectedCategoryId === cat.id
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-white text-gray-700 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'
                            }`}
                        >
                            {cat.name} ({cat.questions?.length || 0})
                        </button>
                    ))}
                </div>

                {/* Question List */}
                <div className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 overflow-hidden">
                    <div className="divide-y divide-gray-100 dark:divide-gray-800">
                        {(!activeCategory || !activeCategory.questions || activeCategory.questions.length === 0) ? (
                            <div className="p-8 text-center text-sm text-gray-500">
                                No questions configured for {activeCategory?.name}.
                            </div>
                        ) : (
                            activeCategory.questions.map((q, idx) => (
                                <div key={q.id} className="p-4 flex items-center justify-between gap-4 hover:bg-gray-50/70 dark:hover:bg-gray-800/50">
                                    <div className="flex items-center gap-3">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                                            {q.sort_order || idx + 1}
                                        </span>
                                        <div>
                                            <div className="text-sm font-semibold text-gray-900 dark:text-white">
                                                {q.question_text}
                                            </div>
                                            <div className="mt-0.5 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                                                <span className="font-mono bg-gray-100 px-1 rounded dark:bg-gray-800">
                                                    key: {q.field_key}
                                                </span>
                                                <span>• type: {q.field_type}</span>
                                                {q.is_mandatory && (
                                                    <span className="text-rose-600 font-medium">• Required</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => openEditModal(q)}
                                            className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-gray-100 rounded dark:hover:bg-gray-800"
                                            title="Edit"
                                        >
                                            <Edit className="h-4 w-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(q.id)}
                                            className="p-1.5 text-gray-500 hover:text-rose-600 hover:bg-gray-100 rounded dark:hover:bg-gray-800"
                                            title="Delete"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900">
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
                            {editingQuestion ? 'Edit Question' : 'Add Requirement Question'}
                        </h2>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Question Text</label>
                                <input
                                    type="text"
                                    required
                                    value={questionForm.data.question_text}
                                    onChange={(e) => questionForm.setData('question_text', e.target.value)}
                                    placeholder="e.g. How many extensions or telephone users do you need?"
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Field Key</label>
                                    <input
                                        type="text"
                                        required
                                        value={questionForm.data.field_key}
                                        onChange={(e) => questionForm.setData('field_key', e.target.value)}
                                        placeholder="e.g. extensions_count"
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Field Type</label>
                                    <select
                                        value={questionForm.data.field_type}
                                        onChange={(e) => questionForm.setData('field_type', e.target.value)}
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                    >
                                        <option value="text">Text</option>
                                        <option value="number">Number</option>
                                        <option value="date">Date</option>
                                        <option value="select">Select / Dropdown</option>
                                        <option value="boolean">Yes / No</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Order Index</label>
                                    <input
                                        type="number"
                                        value={questionForm.data.sort_order}
                                        onChange={(e) => questionForm.setData('sort_order', parseInt(e.target.value, 10))}
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                    />
                                </div>
                                <div className="flex items-center pt-6">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={questionForm.data.is_mandatory}
                                            onChange={(e) => questionForm.setData('is_mandatory', e.target.checked)}
                                            className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                        />
                                        <span className="text-xs font-medium text-gray-700 dark:text-gray-300">Mandatory Question</span>
                                    </label>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                                >
                                    Save Question
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </ClientLayout>
    );
}
