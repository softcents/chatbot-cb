<?php

namespace App\Modules\Sales\Services;

use App\Modules\Leads\Models\Lead;
use App\Modules\Leads\Models\LeadActivity;
use App\Modules\Sales\Models\CustomRequirement;
use App\Modules\Sales\Models\FollowupReminder;
use App\Modules\Sales\Models\Product;
use App\Modules\Sales\Models\ProductCategory;
use App\Modules\Shared\Models\Contact;
use App\Modules\Shared\Models\Conversation;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;

class LeadGenerationService
{
    /**
     * Synchronize and enrich Lead, Contact, CustomRequirement, and FollowupReminder
     * from AI sales conversation analysis.
     */
    public function syncLeadFromSalesData(int $workspaceId, Conversation $conversation, array $salesData): ?Lead
    {
        try {
            // 1. Resolve or create Contact
            $contact = $this->resolveOrCreateContact($workspaceId, $conversation, $salesData);

            // 2. Resolve Product and Category if named
            $product = null;
            $category = null;

            if (! empty($salesData['product_name'])) {
                $productName = trim($salesData['product_name']);
                $product = Product::where('workspace_id', $workspaceId)
                    ->where(function ($q) use ($productName) {
                        $q->where('name', 'like', "%{$productName}%")
                            ->orWhere('slug', 'like', '%' . str()->slug($productName) . '%');
                    })
                    ->first();

                if ($product) {
                    $category = $product->category;
                }
            }

            if (! $category && ! empty($salesData['category_slug'])) {
                $categorySlug = trim($salesData['category_slug']);
                $category = ProductCategory::where('workspace_id', $workspaceId)
                    ->where(function ($q) use ($categorySlug) {
                        $q->where('slug', $categorySlug)
                            ->orWhere('name', 'like', "%{$categorySlug}%");
                    })
                    ->first();
            }

            // 3. Find existing Lead for this conversation or contact or phone
            $lead = null;
            if ($conversation->id) {
                $lead = Lead::where('workspace_id', $workspaceId)
                    ->where('conversation_id', $conversation->id)
                    ->first();
            }

            if (! $lead && $contact) {
                $lead = Lead::where('workspace_id', $workspaceId)
                    ->where('contact_id', $contact->id)
                    ->latest()
                    ->first();
            }

            $phone = $salesData['phone'] ?? $contact?->phone_e164;
            if (! $lead && ! empty($phone)) {
                $lead = Lead::where('workspace_id', $workspaceId)
                    ->where('phone', $phone)
                    ->latest()
                    ->first();
            }

            // 4. Calculate score & score band
            $score = isset($salesData['lead_score']) ? (int) $salesData['lead_score'] : ($lead?->score ?? 60);
            $score = max(0, min(100, $score));
            $scoreBand = match (true) {
                $score >= 80 => 'hot',
                $score >= 50 => 'warm',
                default => 'cold',
            };

            // 5. Calculate lead status
            $isCustom = ! empty($salesData['is_custom_requirement']) || ($salesData['lead_type'] ?? '') === 'custom_requirement';
            $defaultStatus = $isCustom ? 'custom_technical_review' : 'requirement_collected';
            $leadStatus = $salesData['lead_status'] ?? ($lead?->lead_status ?? $defaultStatus);

            // Merge collected requirements
            $existingReqs = $lead?->collected_requirements ?? [];
            $newReqs = $salesData['collected_requirements'] ?? [];
            if (is_array($newReqs)) {
                $mergedReqs = array_merge($existingReqs, array_filter($newReqs, fn ($v) => ! is_null($v) && $v !== ''));
            } else {
                $mergedReqs = $existingReqs;
            }

            // Parse purchase date if present
            $purchaseDate = null;
            if (! empty($salesData['expected_purchase_date'])) {
                try {
                    $purchaseDate = Carbon::parse($salesData['expected_purchase_date'])->toDateString();
                } catch (\Throwable) {
                    $purchaseDate = null;
                }
            }

            // Parse next follow up date if present
            $nextFollowUp = null;
            if (! empty($salesData['next_follow_up_date'])) {
                try {
                    $nextFollowUp = Carbon::parse($salesData['next_follow_up_date'])->toDateTimeString();
                } catch (\Throwable) {
                    $nextFollowUp = null;
                }
            }

            $leadData = [
                'workspace_id' => $workspaceId,
                'contact_id' => $contact?->id,
                'conversation_id' => $conversation->id,
                'source_channel' => $conversation->channel ?? ($salesData['source_channel'] ?? 'chat'),
                'product_id' => $product?->id ?? $lead?->product_id,
                'product_category_id' => $category?->id ?? $product?->category_id ?? $lead?->product_category_id,
                'name' => $salesData['customer_name'] ?? $contact?->full_name ?? $contact?->first_name ?? $lead?->name ?? 'Chat Prospect',
                'phone' => $phone ?? $lead?->phone,
                'email' => $salesData['email'] ?? $contact?->email ?? $lead?->email,
                'company_name' => $salesData['company_name'] ?? $lead?->company_name,
                'designation' => $salesData['designation'] ?? $lead?->designation,
                'business_type' => $salesData['business_type'] ?? $lead?->business_type,
                'lead_type' => $isCustom ? 'custom_requirement' : ($salesData['lead_type'] ?? $lead?->lead_type ?? 'standard_product'),
                'quantity' => $salesData['quantity'] ?? $lead?->quantity,
                'budget' => $salesData['budget'] ?? $lead?->budget,
                'expected_purchase_date' => $purchaseDate ?? $lead?->expected_purchase_date,
                'next_follow_up_at' => $nextFollowUp ?? $lead?->next_follow_up_at,
                'collected_requirements' => $mergedReqs,
                'ai_summary' => $salesData['ai_summary'] ?? $lead?->ai_summary,
                'score' => $score,
                'score_band' => $scoreBand,
                'lead_status' => $leadStatus,
                'last_activity_at' => now(),
            ];

            if ($lead) {
                $lead->update($leadData);
            } else {
                $lead = Lead::create($leadData);
            }

            // 6. Handle Custom Requirement record if detected
            if ($isCustom) {
                CustomRequirement::updateOrCreate(
                    [
                        'workspace_id' => $workspaceId,
                        'lead_id' => $lead->id,
                    ],
                    [
                        'contact_id' => $contact?->id,
                        'conversation_id' => $conversation->id,
                        'title' => $salesData['product_name'] ?? 'Custom Software/Telecom Requirement',
                        'technical_details' => $salesData['custom_requirement_details'] ?? json_encode($mergedReqs, JSON_PRETTY_PRINT),
                        'budget' => $salesData['budget'] ?? null,
                        'expected_delivery_date' => $purchaseDate,
                        'status' => 'pending_technical_review',
                    ]
                );
            }

            // 7. Handle Followup Reminder creation / update
            if ($purchaseDate || $nextFollowUp) {
                $scheduledAt = $nextFollowUp
                    ? Carbon::parse($nextFollowUp)
                    : ($purchaseDate ? Carbon::parse($purchaseDate)->subDays(2)->setTime(10, 0) : now()->addDays(2));

                $productTitle = $product?->name ?? ($salesData['product_name'] ?? 'SoftCents Services');

                FollowupReminder::updateOrCreate(
                    [
                        'workspace_id' => $workspaceId,
                        'lead_id' => $lead->id,
                        'status' => 'pending',
                    ],
                    [
                        'expected_purchase_date' => $purchaseDate,
                        'scheduled_at' => $scheduledAt,
                        'channel' => $conversation->channel ?? 'chat',
                        'reminder_type' => $purchaseDate ? 'purchase_date' : 'general_followup',
                        'message_template' => "Assalamu Alaikum,\nYou previously expressed interest in our {$productTitle} and mentioned planning to purchase around " . ($purchaseDate ?: 'this date') . ".\nWould you like to proceed with the service setup?",
                        'notes' => 'Auto-scheduled by SoftCents AI Sales Hub.',
                    ]
                );
            }

            // 8. Log Lead Activity
            LeadActivity::create([
                'workspace_id' => $workspaceId,
                'lead_id' => $lead->id,
                'type' => 'note',
                'body' => 'AI Sales Agent updated requirement collection. Status: ' . $leadStatus . ' | Score: ' . $score . ' (' . ucfirst($scoreBand) . ')',
                'occurred_at' => now(),
            ]);

            return $lead;
        } catch (\Throwable $e) {
            Log::error('LeadGenerationService::syncLeadFromSalesData failed', [
                'error' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'salesData' => $salesData,
            ]);

            return null;
        }
    }

    /**
     * Resolve existing contact or create a new one safely without duplication.
     */
    private function resolveOrCreateContact(int $workspaceId, Conversation $conversation, array $salesData): ?Contact
    {
        if ($conversation->contact) {
            $contact = $conversation->contact;
            $update = [];

            if (! empty($salesData['customer_name']) && empty($contact->first_name)) {
                $parts = explode(' ', trim($salesData['customer_name']), 2);
                $update['first_name'] = $parts[0];
                $update['last_name'] = $parts[1] ?? '';
            }
            if (! empty($salesData['phone']) && empty($contact->phone_e164)) {
                $update['phone_e164'] = $salesData['phone'];
            }
            if (! empty($salesData['email']) && empty($contact->email)) {
                $update['email'] = $salesData['email'];
            }

            if (! empty($update)) {
                $contact->update($update);
            }

            return $contact;
        }

        // Search contact by phone or email
        $phone = $salesData['phone'] ?? null;
        $email = $salesData['email'] ?? null;

        if ($phone) {
            $contact = Contact::where('workspace_id', $workspaceId)
                ->where('phone_e164', $phone)
                ->first();
            if ($contact) {
                $conversation->update(['contact_id' => $contact->id]);

                return $contact;
            }
        }

        if ($email) {
            $contact = Contact::where('workspace_id', $workspaceId)
                ->where('email', $email)
                ->first();
            if ($contact) {
                $conversation->update(['contact_id' => $contact->id]);

                return $contact;
            }
        }

        // Create new contact
        $name = $salesData['customer_name'] ?? 'Website Visitor';
        $parts = explode(' ', trim($name), 2);

        $contact = Contact::create([
            'workspace_id' => $workspaceId,
            'first_name' => $parts[0] ?? 'Visitor',
            'last_name' => $parts[1] ?? '',
            'phone_e164' => $phone,
            'email' => $email,
            'source' => $conversation->channel ?? 'sales_ai',
        ]);

        $conversation->update(['contact_id' => $contact->id]);

        return $contact;
    }
}
