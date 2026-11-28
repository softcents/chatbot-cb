import React, { useState } from 'react';
import { Head, useForm, router } from '@inertiajs/react';
import ClientLayout from '@/Layouts/ClientLayout';
import { 
    Package, Plus, Edit, Trash2, CheckCircle2, XCircle, 
    Sparkles, ArrowUpDown, ChevronDown, ChevronRight, DollarSign, Send, Wand2
} from 'lucide-react';

export default function ProductCatalogIndex({ categories }) {
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [editingProduct, setEditingProduct] = useState(null);
    const [isProductModalOpen, setIsProductModalOpen] = useState(false);
    const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
    const [isPromptModalOpen, setIsPromptModalOpen] = useState(false);
    const [useNewCategory, setUseNewCategory] = useState(false);

    // AI Prompt Form
    const promptForm = useForm({
        prompt: '',
    });

    // Category Form
    const categoryForm = useForm({
        name: '',
        slug: '',
        description: '',
        sales_priority: 1,
        is_active: true,
    });

    // Product Form
    const productForm = useForm({
        category_id: '',
        category_name: '',
        name: '',
        slug: '',
        description: '',
        sales_priority: 1,
        features: '',
        pricing_notes: '',
        ai_sales_instructions: '',
        is_active: true,
    });

    const openCreateProduct = (catId = null) => {
        setEditingProduct(null);
        productForm.reset();
        setUseNewCategory(!catId && categories.length === 0);
        productForm.setData({
            category_id: catId || (categories[0]?.id || ''),
            category_name: '',
            name: '',
            slug: '',
            description: '',
            sales_priority: 1,
            features: '',
            pricing_notes: '',
            ai_sales_instructions: '',
            is_active: true,
        });
        setIsProductModalOpen(true);
    };

    const openEditProduct = (prod) => {
        setEditingProduct(prod);
        setUseNewCategory(false);
        productForm.setData({
            category_id: prod.category_id,
            category_name: '',
            name: prod.name,
            slug: prod.slug,
            description: prod.description || '',
            sales_priority: prod.sales_priority || 1,
            features: Array.isArray(prod.features) ? prod.features.join('\n') : '',
            pricing_notes: prod.pricing_json ? JSON.stringify(prod.pricing_json, null, 2) : '',
            ai_sales_instructions: prod.ai_sales_instructions || '',
            is_active: prod.status === 'active',
        });
        setIsProductModalOpen(true);
    };

    const handleSaveProduct = (e) => {
        e.preventDefault();
        const payload = {
            category_id: useNewCategory ? null : productForm.data.category_id,
            category_name: useNewCategory ? productForm.data.category_name : null,
            name: productForm.data.name,
            slug: productForm.data.slug,
            description: productForm.data.description,
            sales_priority: parseInt(productForm.data.sales_priority, 10),
            features: productForm.data.features ? productForm.data.features.split('\n').map(s => s.trim()).filter(Boolean) : [],
            pricing_json: productForm.data.pricing_notes ? (() => {
                try { return JSON.parse(productForm.data.pricing_notes); } catch { return { note: productForm.data.pricing_notes }; }
            })() : null,
            ai_sales_instructions: productForm.data.ai_sales_instructions,
            is_active: productForm.data.is_active,
        };

        if (editingProduct) {
            router.put(route('client.sales.products.update', editingProduct.id), payload, {
                onSuccess: () => setIsProductModalOpen(false),
            });
        } else {
            router.post(route('client.sales.products.store'), payload, {
                onSuccess: () => setIsProductModalOpen(false),
            });
        }
    };

    const handlePromptSubmit = (e) => {
        e.preventDefault();
        if (!promptForm.data.prompt.trim()) return;

        promptForm.post(route('client.sales.products.from-prompt'), {
            onSuccess: () => {
                setIsPromptModalOpen(false);
                promptForm.reset();
            },
        });
    };

    const handleDeleteProduct = (prodId) => {
        if (confirm('Are you sure you want to delete this product?')) {
            router.delete(route('client.sales.products.destroy', prodId));
        }
    };

    const handleSaveCategory = (e) => {
        e.preventDefault();
        router.post(route('client.sales.products.categories.store'), categoryForm.data, {
            onSuccess: () => {
                setIsCategoryModalOpen(false);
                categoryForm.reset();
            },
        });
    };

    return (
        <ClientLayout>
            <Head title="Product Catalog Management - AI Sales Hub" />

            <div className="max-w-7xl mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                            Product & Service Catalog
                        </h1>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            প্রোডাক্টের আগে ক্যাটাগরি করার প্রয়োজন নেই—প্রম্পট দিলে AI স্বয়ংক্রিয়ভাবে ক্যাটাগরি ও প্রোডাক্ট তৈরি করে নিবে।
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {/* AI Prompt Button */}
                        <button
                            onClick={() => setIsPromptModalOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 px-4 py-2 text-sm font-bold text-white shadow-md hover:from-indigo-500 hover:to-pink-500 transition-all"
                        >
                            <Sparkles className="h-4 w-4" /> Prompt দিয়ে প্রোডাক্ট যোগ করুন
                        </button>

                        <button
                            onClick={() => openCreateProduct()}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
                        >
                            <Plus className="h-4 w-4" /> Add Product
                        </button>

                        <button
                            onClick={() => setIsCategoryModalOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
                        >
                            <Plus className="h-4 w-4" /> Category
                        </button>
                    </div>
                </div>

                {/* Categories & Products */}
                <div className="space-y-6">
                    {categories.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-gray-300 p-12 text-center dark:border-gray-700">
                            <Package className="mx-auto h-12 w-12 text-gray-400" />
                            <h3 className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">কোনো প্রোডাক্ট বা ক্যাটাগরি নেই</h3>
                            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                সরাসরি প্রম্পট লিখে দিন, AI নিজ দায়িত্বে ক্যাটাগরি ও প্রোডাক্ট তৈরি করে নিবে।
                            </p>
                            <div className="mt-6">
                                <button
                                    onClick={() => setIsPromptModalOpen(true)}
                                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
                                >
                                    <Sparkles className="h-4 w-4" /> Prompt দিয়ে তৈরি করুন
                                </button>
                            </div>
                        </div>
                    ) : (
                        categories.map((category) => (
                            <div key={category.id} className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 overflow-hidden">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-gray-50/80 border-b border-gray-100 dark:bg-gray-800/40 dark:border-gray-800 gap-3">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                                                {category.name}
                                            </h2>
                                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                category.sales_priority === 1
                                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                                                    : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400'
                                            }`}>
                                                Priority {category.sales_priority} {category.sales_priority === 1 ? '(Primary Focus)' : ''}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                            {category.description || 'Category solutions & services'}
                                        </p>
                                    </div>

                                    <button
                                        onClick={() => openCreateProduct(category.id)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500 self-start sm:self-auto"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Add Product
                                    </button>
                                </div>

                                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                                    {category.products.length === 0 ? (
                                        <div className="p-6 text-center text-sm text-gray-500">
                                            No products in this category yet.
                                        </div>
                                    ) : (
                                        category.products.map((product) => (
                                            <div key={product.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-gray-50/60 dark:hover:bg-gray-800/40">
                                                <div className="space-y-1 max-w-2xl">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold text-sm text-gray-900 dark:text-white">
                                                            {product.name}
                                                        </span>
                                                        <span className="text-xs font-mono text-gray-400">
                                                            ({product.slug})
                                                        </span>
                                                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                                            Pri {product.sales_priority}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                                                        {product.description}
                                                    </p>
                                                    {product.ai_sales_instructions && (
                                                        <div className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400">
                                                            <Sparkles className="h-3 w-3 shrink-0" />
                                                            <span className="italic line-clamp-1">AI Rule: {product.ai_sales_instructions}</span>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-2 self-end sm:self-auto">
                                                    <button
                                                        onClick={() => openEditProduct(product)}
                                                        className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-gray-100 rounded dark:hover:bg-gray-800"
                                                        title="Edit"
                                                    >
                                                        <Edit className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteProduct(product.id)}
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
                        ))
                    )}
                </div>
            </div>

            {/* AI Prompt Modal: "Prompt দিব তখন ক্যাটাগরি তৈরি করে নিবে" */}
            {isPromptModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                    <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-gray-900 border border-indigo-100 dark:border-indigo-950">
                        <div className="flex items-center gap-2 mb-2">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400">
                                <Sparkles className="h-4 w-4" />
                            </span>
                            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                                Prompt দিয়ে প্রোডাক্ট ও ক্যাটাগরি তৈরি করুন
                            </h2>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                            আগে ক্যাটাগরি তৈরি করার দরকার নেই। আপনি শুধু বাংলায় বা ইংরেজিতে লিখুন কী কী প্রোডাক্ট অ্যাড করতে চান, AI স্বয়ংক্রিয়ভাবে ক্যাটাগরি ও প্রোডাক্ট সাজিয়ে নিবে।
                        </p>

                        <form onSubmit={handlePromptSubmit} className="space-y-4">
                            <div>
                                <textarea
                                    rows="5"
                                    required
                                    value={promptForm.data.prompt}
                                    onChange={(e) => promptForm.setData('prompt', e.target.value)}
                                    placeholder="উদাহরণ:&#10;Hosting সার্ভিসে Shared Hosting (মাসিক ৫০০ টাকা), VPS Server (২০০০ টাকা), Dedicated Server (১০,০০০ টাকা) যোগ করো।&#10;অথবা: SMS API, Voice SMS, OTP SMS প্রোডাক্টগুলো প্রাইস ও ফিচারসহ অ্যাড করো।"
                                    className="w-full rounded-xl border border-gray-300 p-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>

                            <div className="flex flex-wrap gap-2 text-xs">
                                <span className="text-gray-400 font-medium">কুইক উদাহরণ:</span>
                                <button
                                    type="button"
                                    onClick={() => promptForm.setData('prompt', 'Hosting সার্ভিস ক্যাটাগরিতে Shared Hosting (500 BDT), VPS Cloud Server (2500 BDT) এবং Dedicated Server ফিচারসহ যোগ করো।')}
                                    className="rounded bg-indigo-50 px-2 py-0.5 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-300"
                                >
                                    + Web Hosting
                                </button>
                                <button
                                    type="button"
                                    onClick={() => promptForm.setData('prompt', 'CRM & ERP ক্যাটাগরিতে Custom CRM Software, Inventory Management এবং HR Payroll সফটওয়্যার যোগ করো।')}
                                    className="rounded bg-purple-50 px-2 py-0.5 text-purple-700 hover:bg-purple-100 dark:bg-purple-950 dark:text-purple-300"
                                >
                                    + CRM & Software
                                </button>
                            </div>

                            <div className="flex justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setIsPromptModalOpen(false)}
                                    disabled={promptForm.processing}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={promptForm.processing}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-bold text-white hover:bg-indigo-500 shadow-md disabled:opacity-50"
                                >
                                    {promptForm.processing ? (
                                        <>প্রসেস হচ্ছে...</>
                                    ) : (
                                        <>
                                            <Wand2 className="h-4 w-4" /> Generate & Save
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Product Modal */}
            {isProductModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-xl rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900 max-h-[90vh] overflow-y-auto">
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
                            {editingProduct ? 'Edit Product / Service' : 'Add Product / Service'}
                        </h2>
                        <form onSubmit={handleSaveProduct} className="space-y-4">
                            {/* Category Selection or New Category on the fly */}
                            <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3 dark:border-gray-800 dark:bg-gray-800/40 space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                                        Category
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setUseNewCategory(!useNewCategory)}
                                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                                    >
                                        {useNewCategory ? '← বিদ্যমান ক্যাটাগরি বেছে নিন' : '+ নতুন ক্যাটাগরি লিখুন'}
                                    </button>
                                </div>

                                {useNewCategory ? (
                                    <input
                                        type="text"
                                        required
                                        placeholder="নতুন ক্যাটাগরির নাম (যেমন: Cloud Hosting, Software)"
                                        value={productForm.data.category_name}
                                        onChange={(e) => productForm.setData('category_name', e.target.value)}
                                        className="w-full rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:ring-1 focus:ring-indigo-500"
                                    />
                                ) : (
                                    <select
                                        value={productForm.data.category_id}
                                        onChange={(e) => productForm.setData('category_id', e.target.value)}
                                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                    >
                                        {categories.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name} (Priority {c.sales_priority})
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Product Name</label>
                                <input
                                    type="text"
                                    required
                                    value={productForm.data.name}
                                    onChange={(e) => productForm.setData('name', e.target.value)}
                                    placeholder="e.g. Dedicated PBX Server"
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Slug</label>
                                    <input
                                        type="text"
                                        value={productForm.data.slug}
                                        onChange={(e) => productForm.setData('slug', e.target.value)}
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Sales Priority (1 = Highest)</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="100"
                                        value={productForm.data.sales_priority}
                                        onChange={(e) => productForm.setData('sales_priority', e.target.value)}
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Description</label>
                                <textarea
                                    rows="2"
                                    value={productForm.data.description}
                                    onChange={(e) => productForm.setData('description', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Key Features (One per line)</label>
                                <textarea
                                    rows="3"
                                    value={productForm.data.features}
                                    onChange={(e) => productForm.setData('features', e.target.value)}
                                    placeholder="Extension management&#10;Call recording&#10;IVR menu"
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white font-mono"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Pricing / Package JSON or Notes</label>
                                <textarea
                                    rows="2"
                                    value={productForm.data.pricing_notes}
                                    onChange={(e) => productForm.setData('pricing_notes', e.target.value)}
                                    placeholder='{"monthly": 2500, "setup": 1000}'
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white font-mono"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">AI Sales Instructions</label>
                                <textarea
                                    rows="2"
                                    value={productForm.data.ai_sales_instructions}
                                    onChange={(e) => productForm.setData('ai_sales_instructions', e.target.value)}
                                    placeholder="Explain benefits over on-prem PBX; offer Cloud PBX before standalone SIP."
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setIsProductModalOpen(false)}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                                >
                                    Save Product
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Category Modal */}
            {isCategoryModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900">
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
                            Add Category
                        </h2>
                        <form onSubmit={handleSaveCategory} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Category Name</label>
                                <input
                                    type="text"
                                    required
                                    value={categoryForm.data.name}
                                    onChange={(e) => categoryForm.setData('name', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Sales Priority (1 = Primary focus)</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="100"
                                    value={categoryForm.data.sales_priority}
                                    onChange={(e) => categoryForm.setData('sales_priority', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Description</label>
                                <textarea
                                    rows="2"
                                    value={categoryForm.data.description}
                                    onChange={(e) => categoryForm.setData('description', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setIsCategoryModalOpen(false)}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                                >
                                    Create Category
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </ClientLayout>
    );
}
