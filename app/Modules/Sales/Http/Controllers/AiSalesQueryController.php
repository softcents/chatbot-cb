<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\AI\Services\LlmGateway;
use App\Modules\Leads\Models\Lead;
use App\Modules\Sales\Models\CustomRequirement;
use App\Modules\Sales\Models\FollowupReminder;
use App\Modules\Sales\Models\ProductCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AiSalesQueryController extends Controller
{
    public function __construct(private LlmGateway $llmGateway) {}

    private function workspaceId(Request $request): int
    {
        return (int) ($request->user()->current_workspace_id ?? $request->user()->workspace_id);
    }

    public function query(Request $request): JsonResponse
    {
        $wid = $this->workspaceId($request);
        $question = trim($request->input('query', ''));

        if (empty($question)) {
            return response()->json(['error' => 'Query is required.'], 422);
        }

        // Gather real CRM metrics snapshot
        $totalLeads = Lead::where('workspace_id', $wid)->count();
        $hotLeads = Lead::where('workspace_id', $wid)->where('score_band', 'hot')->count();
        $warmLeads = Lead::where('workspace_id', $wid)->where('score_band', 'warm')->count();
        $coldLeads = Lead::where('workspace_id', $wid)->where('score_band', 'cold')->count();
        $wonLeads = Lead::where('workspace_id', $wid)->where('lead_status', 'won')->count();

        $customPending = CustomRequirement::where('workspace_id', $wid)
            ->where('status', 'pending_technical_review')
            ->count();

        $upcomingFollowups = FollowupReminder::where('workspace_id', $wid)
            ->where('status', 'pending')
            ->where('scheduled_at', '>=', now())
            ->where('scheduled_at', '<=', now()->addDays(7))
            ->count();

        $recentLeads = Lead::where('workspace_id', $wid)
            ->with(['product', 'productCategory'])
            ->latest()
            ->take(10)
            ->get()
            ->map(fn ($l) => [
                'name' => $l->name,
                'phone' => $l->phone,
                'product' => $l->product?->name ?? 'N/A',
                'category' => $l->productCategory?->name ?? 'N/A',
                'status' => $l->lead_status,
                'score' => $l->score,
                'score_band' => $l->score_band,
                'expected_purchase_date' => $l->expected_purchase_date,
            ]);

        $prompt = <<<PROMPT
You are the SoftCents CRM Analytics Assistant.
Answer the user's natural language business/sales question accurately using this live snapshot:
CRM Metrics:
- Total Leads: {$totalLeads}
- Hot Leads: {$hotLeads}
- Warm Leads: {$warmLeads}
- Cold Leads: {$coldLeads}
- Won Leads: {$wonLeads}
- Custom Requirements Pending Review: {$customPending}
- Upcoming Follow-up Reminders (Next 7 Days): {$upcomingFollowups}

Recent Leads Sample:
{$recentLeads->toJson(JSON_PRETTY_PRINT)}

Question: {$question}
Provide a concise, helpful summary in friendly Bengali and/or English. Highlight key actions if needed.
PROMPT;

        try {
            $response = $this->llmGateway->chat(
                $wid,
                [
                    ['role' => 'system', 'content' => 'You are an expert sales analyst assistant.'],
                    ['role' => 'user', 'content' => $prompt],
                ],
                ['max_tokens' => 350]
            );

            return response()->json([
                'answer' => $response->content,
                'metrics' => [
                    'total_leads' => $totalLeads,
                    'hot_leads' => $hotLeads,
                    'warm_leads' => $warmLeads,
                    'pending_reviews' => $customPending,
                    'upcoming_followups' => $upcomingFollowups,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'answer' => "Total Leads: {$totalLeads} (Hot: {$hotLeads}, Warm: {$warmLeads}, Cold: {$coldLeads}, Won: {$wonLeads}). Pending Custom Reviews: {$customPending}. Upcoming Followups: {$upcomingFollowups}.",
                'metrics' => [
                    'total_leads' => $totalLeads,
                    'hot_leads' => $hotLeads,
                    'warm_leads' => $warmLeads,
                    'pending_reviews' => $customPending,
                    'upcoming_followups' => $upcomingFollowups,
                ],
            ]);
        }
    }
}
