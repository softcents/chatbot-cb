<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Leads\Models\Lead;
use App\Modules\Sales\Models\CustomRequirement;
use App\Modules\Sales\Models\FollowupReminder;
use App\Modules\Sales\Models\Product;
use App\Modules\Sales\Models\ProductCategory;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SalesDashboardController extends Controller
{
    private function workspaceId(Request $request): int
    {
        return (int) ($request->user()->current_workspace_id ?? $request->user()->workspace_id);
    }

    public function index(Request $request): Response
    {
        $wid = $this->workspaceId($request);

        // Core metric counts
        $totalLeads = Lead::where('workspace_id', $wid)->count();
        $hotLeads = Lead::where('workspace_id', $wid)->where('score_band', 'hot')->count();
        $warmLeads = Lead::where('workspace_id', $wid)->where('score_band', 'warm')->count();
        $coldLeads = Lead::where('workspace_id', $wid)->where('score_band', 'cold')->count();

        $wonLeads = Lead::where('workspace_id', $wid)->where('lead_status', 'won')->count();
        $conversionRate = $totalLeads > 0 ? round(($wonLeads / $totalLeads) * 100, 1) : 0;

        $pendingReviews = CustomRequirement::where('workspace_id', $wid)
            ->where('status', 'pending_technical_review')
            ->count();

        $upcomingReminders = FollowupReminder::where('workspace_id', $wid)
            ->where('status', 'pending')
            ->where('scheduled_at', '>=', now())
            ->where('scheduled_at', '<=', now()->addDays(7))
            ->count();

        $overdueReminders = FollowupReminder::where('workspace_id', $wid)
            ->where(function ($q) {
                $q->where('status', 'overdue')
                    ->orWhere(function ($sub) {
                        $sub->where('status', 'pending')->where('scheduled_at', '<', now());
                    });
            })
            ->count();

        // Breakdown by Category
        $categories = ProductCategory::where('workspace_id', $wid)
            ->withCount(['leads' => function ($q) use ($wid) {
                $q->where('workspace_id', $wid);
            }])
            ->orderBy('sales_priority')
            ->get();

        // Recent 10 Leads
        $recentLeads = Lead::where('workspace_id', $wid)
            ->with(['product', 'productCategory', 'contact'])
            ->latest()
            ->take(10)
            ->get();

        // Next 5 upcoming follow-ups
        $nextFollowups = FollowupReminder::where('workspace_id', $wid)
            ->where('status', 'pending')
            ->with(['lead'])
            ->orderBy('scheduled_at')
            ->take(5)
            ->get();

        return Inertia::render('Sales/Dashboard', [
            'metrics' => [
                'total_leads' => $totalLeads,
                'hot_leads' => $hotLeads,
                'warm_leads' => $warmLeads,
                'cold_leads' => $coldLeads,
                'won_leads' => $wonLeads,
                'conversion_rate' => $conversionRate,
                'pending_custom_reviews' => $pendingReviews,
                'upcoming_reminders' => $upcomingReminders,
                'overdue_reminders' => $overdueReminders,
            ],
            'categories' => $categories,
            'recent_leads' => $recentLeads,
            'next_followups' => $nextFollowups,
        ]);
    }
}
