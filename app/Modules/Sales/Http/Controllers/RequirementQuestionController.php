<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\Product;
use App\Modules\Sales\Models\ProductCategory;
use App\Modules\Sales\Models\ProductRequirementQuestion;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class RequirementQuestionController extends Controller
{
    private function workspaceId(Request $request): int
    {
        return (int) ($request->user()->current_workspace_id ?? $request->user()->workspace_id);
    }

    public function index(Request $request): Response
    {
        $wid = $this->workspaceId($request);

        $categories = ProductCategory::where('workspace_id', $wid)
            ->with(['questions' => function ($q) {
                $q->orderBy('order');
            }, 'products' => function ($q) {
                $q->orderBy('sales_priority')->select('id', 'category_id', 'name');
            }])
            ->orderBy('sales_priority')
            ->get();

        return Inertia::render('Sales/Questions/Index', [
            'categories' => $categories,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        $validated = $request->validate([
            'category_id' => 'required|exists:sales_product_categories,id',
            'product_id' => 'nullable|exists:sales_products,id',
            'field_key' => 'required|string|max:100',
            'question_text' => 'required|string|max:255',
            'field_type' => 'required|string|in:text,number,date,select,boolean',
            'options_json' => 'nullable|array',
            'is_mandatory' => 'boolean',
            'sort_order' => 'nullable|integer',
        ]);

        $order = $validated['sort_order'] ?? (ProductRequirementQuestion::where('category_id', $validated['category_id'])->max('order') + 1);

        ProductRequirementQuestion::create([
            'workspace_id' => $wid,
            'category_id' => $validated['category_id'],
            'product_id' => $validated['product_id'] ?? null,
            'field_key' => $validated['field_key'],
            'label' => $validated['question_text'],
            'question_text' => $validated['question_text'],
            'question_type' => $validated['field_type'],
            'options_json' => $validated['options_json'] ?? null,
            'is_required' => $request->boolean('is_mandatory', false),
            'order' => $order,
        ]);

        return redirect()->back()->with('success', 'Question added successfully.');
    }

    public function update(Request $request, ProductRequirementQuestion $question): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        abort_unless($question->workspace_id === $wid, 403);

        $validated = $request->validate([
            'question_text' => 'required|string|max:255',
            'field_type' => 'required|string|in:text,number,date,select,boolean',
            'options_json' => 'nullable|array',
            'is_mandatory' => 'boolean',
            'sort_order' => 'nullable|integer',
        ]);

        $question->update([
            'label' => $validated['question_text'],
            'question_text' => $validated['question_text'],
            'question_type' => $validated['field_type'],
            'options_json' => $validated['options_json'] ?? null,
            'is_required' => $request->boolean('is_mandatory', false),
            'order' => $validated['sort_order'] ?? $question->order,
        ]);

        return redirect()->back()->with('success', 'Question updated successfully.');
    }

    public function destroy(Request $request, ProductRequirementQuestion $question): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        abort_unless($question->workspace_id === $wid, 403);

        $question->delete();

        return redirect()->back()->with('success', 'Question deleted.');
    }
}
