<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\CustomQuotation;
use App\Modules\Sales\Models\CustomRequirement;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CustomRequirementController extends Controller
{
    private function workspaceId(Request $request): int
    {
        return (int) ($request->user()->current_workspace_id ?? $request->user()->workspace_id);
    }

    public function index(Request $request): Response
    {
        $wid = $this->workspaceId($request);
        $status = $request->input('status');

        $query = CustomRequirement::where('workspace_id', $wid)
            ->with(['lead', 'contact', 'conversation', 'quotations'])
            ->latest();

        if ($status) {
            $query->where('status', $status);
        }

        $requirements = $query->paginate(25);

        return Inertia::render('Sales/CustomRequirements/Index', [
            'requirements' => $requirements,
            'currentStatus' => $status,
        ]);
    }

    public function updateStatus(Request $request, CustomRequirement $requirement): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        abort_unless($requirement->workspace_id === $wid, 403);

        $validated = $request->validate([
            'status' => 'required|in:pending_technical_review,under_review,quotation_prepared,approved,rejected',
            'review_notes' => 'nullable|string',
        ]);

        $validated['reviewed_by_user_id'] = $request->user()->id;

        $requirement->update($validated);

        // Also sync lead status if needed
        if ($requirement->lead) {
            if ($validated['status'] === 'approved') {
                $requirement->lead->update(['lead_status' => 'proposal_pending']);
            } elseif ($validated['status'] === 'rejected') {
                $requirement->lead->update(['lead_status' => 'lost']);
            }
        }

        return redirect()->back()->with('success', 'Custom requirement review updated.');
    }

    public function storeQuotation(Request $request, CustomRequirement $requirement): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        abort_unless($requirement->workspace_id === $wid, 403);

        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.description' => 'required|string',
            'items.*.qty' => 'required|numeric|min:1',
            'items.*.unit_price' => 'required|numeric|min:0',
            'currency' => 'nullable|string|max:10',
            'validity_date' => 'nullable|date',
            'notes' => 'nullable|string',
        ]);

        $subtotal = 0;
        $items = [];
        foreach ($validated['items'] as $item) {
            $total = (float) $item['qty'] * (float) $item['unit_price'];
            $items[] = [
                'description' => $item['description'],
                'qty' => $item['qty'],
                'unit_price' => $item['unit_price'],
                'total' => $total,
            ];
            $subtotal += $total;
        }

        $quotationNumber = 'QT-' . strtoupper(uniqid());

        CustomQuotation::create([
            'workspace_id' => $wid,
            'custom_requirement_id' => $requirement->id,
            'lead_id' => $requirement->lead_id,
            'quotation_number' => $quotationNumber,
            'items_json' => $items,
            'subtotal' => $subtotal,
            'tax' => 0,
            'total_amount' => $subtotal,
            'currency' => $validated['currency'] ?? 'BDT',
            'validity_date' => $validated['validity_date'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'status' => 'draft',
        ]);

        $requirement->update(['status' => 'quotation_prepared']);

        return redirect()->back()->with('success', "Quotation {$quotationNumber} prepared successfully.");
    }
}
