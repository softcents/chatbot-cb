<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\AI\Services\LlmGateway;
use App\Modules\Sales\Models\Product;
use App\Modules\Sales\Models\ProductCategory;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProductCatalogController extends Controller
{
    public function __construct(private LlmGateway $llmGateway) {}

    private function workspaceId(Request $request): int
    {
        return (int) ($request->user()->current_workspace_id ?? $request->user()->workspace_id);
    }

    public function index(Request $request): Response
    {
        $wid = $this->workspaceId($request);

        $categories = ProductCategory::where('workspace_id', $wid)
            ->with(['products' => function ($q) {
                $q->orderBy('sales_priority')->orderBy('name');
            }])
            ->orderBy('sales_priority')
            ->orderBy('name')
            ->get();

        return Inertia::render('Sales/Products/Index', [
            'categories' => $categories,
        ]);
    }

    public function storeCategory(Request $request): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        $validated = $request->validate([
            'name' => 'required|string|max:190',
            'slug' => 'nullable|string|max:190',
            'description' => 'nullable|string',
            'sales_priority' => 'required|integer|min:1|max:100',
            'is_active' => 'boolean',
        ]);

        $validated['workspace_id'] = $wid;
        $validated['slug'] = ! empty($validated['slug']) ? str()->slug($validated['slug']) : str()->slug($validated['name']);
        $validated['is_active'] = $request->boolean('is_active', true);

        ProductCategory::create($validated);

        return redirect()->back()->with('success', 'Product category created successfully.');
    }

    public function updateCategory(Request $request, ProductCategory $category): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        abort_unless($category->workspace_id === $wid, 403);

        $validated = $request->validate([
            'name' => 'required|string|max:190',
            'slug' => 'nullable|string|max:190',
            'description' => 'nullable|string',
            'sales_priority' => 'required|integer|min:1|max:100',
            'is_active' => 'boolean',
        ]);

        if (! empty($validated['slug'])) {
            $validated['slug'] = str()->slug($validated['slug']);
        }
        $validated['is_active'] = $request->boolean('is_active', true);

        $category->update($validated);

        return redirect()->back()->with('success', 'Category updated successfully.');
    }

    public function destroyCategory(Request $request, ProductCategory $category): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        abort_unless($category->workspace_id === $wid, 403);

        $category->products()->delete();
        $category->questions()->delete();
        $category->delete();

        return redirect()->back()->with('success', 'Category and its products deleted.');
    }

    public function storeProduct(Request $request): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        $validated = $request->validate([
            'category_id' => 'nullable|exists:sales_product_categories,id',
            'category_name' => 'nullable|string|max:190',
            'name' => 'required|string|max:190',
            'slug' => 'nullable|string|max:190',
            'description' => 'nullable|string',
            'features' => 'nullable|array',
            'pricing_json' => 'nullable|array',
            'packages_json' => 'nullable|array',
            'sales_priority' => 'required|integer|min:1|max:100',
            'is_active' => 'boolean',
            'media_url' => 'nullable|string|max:500',
            'ai_sales_instructions' => 'nullable|string',
        ]);

        // Auto-create or resolve category if not selected
        if (empty($validated['category_id']) && ! empty($validated['category_name'])) {
            $catName = trim($validated['category_name']);
            $cat = ProductCategory::firstOrCreate(
                [
                    'workspace_id' => $wid,
                    'name' => $catName,
                ],
                [
                    'slug' => str()->slug($catName),
                    'sales_priority' => 2,
                    'is_active' => true,
                ]
            );
            $validated['category_id'] = $cat->id;
        } elseif (empty($validated['category_id'])) {
            $cat = ProductCategory::firstOrCreate(
                [
                    'workspace_id' => $wid,
                    'name' => 'General Solutions',
                ],
                [
                    'slug' => 'general-solutions',
                    'sales_priority' => 3,
                    'is_active' => true,
                ]
            );
            $validated['category_id'] = $cat->id;
        }
        unset($validated['category_name']);

        $validated['workspace_id'] = $wid;
        $validated['slug'] = ! empty($validated['slug']) ? str()->slug($validated['slug']) : str()->slug($validated['name']);
        $validated['status'] = $request->boolean('is_active', true) ? 'active' : 'inactive';
        unset($validated['is_active']);

        Product::create($validated);

        return redirect()->back()->with('success', 'Product created successfully.');
    }

    public function updateProduct(Request $request, Product $product): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        abort_unless($product->workspace_id === $wid, 403);

        $validated = $request->validate([
            'category_id' => 'nullable|exists:sales_product_categories,id',
            'category_name' => 'nullable|string|max:190',
            'name' => 'required|string|max:190',
            'slug' => 'nullable|string|max:190',
            'description' => 'nullable|string',
            'features' => 'nullable|array',
            'pricing_json' => 'nullable|array',
            'packages_json' => 'nullable|array',
            'sales_priority' => 'required|integer|min:1|max:100',
            'is_active' => 'boolean',
            'media_url' => 'nullable|string|max:500',
            'ai_sales_instructions' => 'nullable|string',
        ]);

        if (empty($validated['category_id']) && ! empty($validated['category_name'])) {
            $catName = trim($validated['category_name']);
            $cat = ProductCategory::firstOrCreate(
                [
                    'workspace_id' => $wid,
                    'name' => $catName,
                ],
                [
                    'slug' => str()->slug($catName),
                    'sales_priority' => 2,
                    'is_active' => true,
                ]
            );
            $validated['category_id'] = $cat->id;
        }
        unset($validated['category_name']);

        if (! empty($validated['slug'])) {
            $validated['slug'] = str()->slug($validated['slug']);
        }
        $validated['status'] = $request->boolean('is_active', true) ? 'active' : 'inactive';
        unset($validated['is_active']);

        $product->update($validated);

        return redirect()->back()->with('success', 'Product updated successfully.');
    }

    public function destroyProduct(Request $request, Product $product): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        abort_unless($product->workspace_id === $wid, 403);

        $product->delete();

        return redirect()->back()->with('success', 'Product deleted.');
    }

    /**
     * Create products & categories directly from a natural language prompt.
     * The user does NOT need to create categories beforehand.
     */
    public function storeFromPrompt(Request $request): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        $userPrompt = trim($request->input('prompt', ''));

        if (empty($userPrompt)) {
            return redirect()->back()->with('error', 'Please provide a prompt describing the products or services.');
        }

        $combinedPrompt = <<<PROMPT
You are a product catalog parser.
The user provided this prompt describing products/services in Bengali, English, or mixed language:
"{$userPrompt}"

Your job:
1. Identify or invent logical product categories for them (e.g. "PBX Solutions", "SMS Solutions", "WhatsApp PBX", "Web Hosting", "Software", etc.).
2. Extract each individual product's name, description, priority, pricing, and key features.

Return ONLY a valid JSON array of objects without markdown fences:
[
  {
    "category_name": "Category Name",
    "category_priority": 1,
    "product_name": "Product Name",
    "description": "Short description",
    "sales_priority": 1,
    "pricing_notes": "Pricing details if mentioned",
    "features": ["Feature 1", "Feature 2"],
    "ai_sales_instructions": "Guidelines on how AI should pitch this"
  }
]
PROMPT;

        try {
            $response = $this->llmGateway->chat(
                $wid,
                [
                    ['role' => 'user', 'content' => $combinedPrompt],
                ],
                ['max_tokens' => 1200]
            );

            $raw = trim($response->content);
            if (preg_match('/\[.*\]/s', $raw, $m)) {
                $raw = $m[0];
            }

            $items = json_decode($raw, true);
            if (! is_array($items) || empty($items)) {
                return redirect()->back()->with('error', 'Could not parse products from prompt. Please check your wording and try again.');
            }

            $createdCount = 0;
            foreach ($items as $item) {
                if (empty($item['product_name'])) {
                    continue;
                }

                $catName = ! empty($item['category_name']) ? trim($item['category_name']) : 'General Solutions';
                $category = ProductCategory::firstOrCreate(
                    [
                        'workspace_id' => $wid,
                        'name' => $catName,
                    ],
                    [
                        'slug' => str()->slug($catName),
                        'sales_priority' => isset($item['category_priority']) ? (int) $item['category_priority'] : 2,
                        'is_active' => true,
                    ]
                );

                $prodName = trim($item['product_name']);
                Product::updateOrCreate(
                    [
                        'workspace_id' => $wid,
                        'category_id' => $category->id,
                        'name' => $prodName,
                    ],
                    [
                        'slug' => str()->slug($prodName),
                        'description' => $item['description'] ?? null,
                        'features' => ! empty($item['features']) && is_array($item['features']) ? $item['features'] : [],
                        'pricing_json' => ! empty($item['pricing_notes']) ? ['note' => $item['pricing_notes']] : null,
                        'sales_priority' => isset($item['sales_priority']) ? (int) $item['sales_priority'] : 2,
                        'status' => 'active',
                        'ai_sales_instructions' => $item['ai_sales_instructions'] ?? null,
                    ]
                );

                $createdCount++;
            }

            return redirect()->back()->with('success', "{$createdCount} product(s) and their categories were successfully created from your prompt.");
        } catch (\Throwable $e) {
            return redirect()->back()->with('error', 'AI processing error: ' . $e->getMessage());
        }
    }
}
