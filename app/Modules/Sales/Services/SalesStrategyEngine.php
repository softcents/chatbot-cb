<?php

namespace App\Modules\Sales\Services;

use App\Modules\Sales\Models\Product;
use App\Modules\Sales\Models\ProductCategory;
use App\Modules\Sales\Models\ProductRequirementQuestion;
use App\Modules\Shared\Models\Conversation;
use App\Modules\Shared\Models\Message;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;

class SalesStrategyEngine
{
    public function __construct(
        private LeadGenerationService $leadGenService
    ) {}

    /**
     * Build dynamic sales instructions, catalog priorities, and dynamic question guides
     * to inject into the Chatbot system prompt.
     */
    public function buildSalesPrompt(int $workspaceId, ?Conversation $conversation = null): string
    {
        // 1. Fetch active categories ordered by priority
        $categories = ProductCategory::where('workspace_id', $workspaceId)
            ->where('is_active', true)
            ->with(['products' => function ($q) {
                $q->where('status', 'active')->orderBy('sales_priority')->orderBy('name');
            }, 'questions' => function ($q) {
                $q->orderBy('order');
            }])
            ->orderBy('sales_priority')
            ->orderBy('name')
            ->get();

        if ($categories->isEmpty()) {
            return '';
        }

        $catalogLines = [];
        $questionsLines = [];

        foreach ($categories as $cat) {
            $catProducts = $cat->products;
            $prodNames = $catProducts->map(function ($p) {
                $price = ! empty($p->pricing_json['base_price']) ? " ({$p->pricing_json['base_price']} BDT)" : '';
                return "{$p->name}{$price}";
            })->implode(', ');

            $catalogLines[] = "- **{$cat->name}** (Priority {$cat->sales_priority}): {$prodNames}";

            if ($cat->questions->isNotEmpty()) {
                $qKeys = $cat->questions->pluck('question_text')->take(4)->implode('; ');
                $questionsLines[] = "• {$cat->name} key questions: {$qKeys}";
            }
        }

        $catalogContext = implode("\n", $catalogLines);
        $questionsContext = implode("\n", $questionsLines);

        // Check if there is already an active lead for this conversation to avoid re-asking questions
        $knownInfo = '';
        if ($conversation) {
            $lead = \App\Modules\Leads\Models\Lead::where('workspace_id', $workspaceId)
                ->where('conversation_id', $conversation->id)
                ->first();

            if ($lead) {
                $collected = $lead->collected_requirements ?: [];
                $known = [
                    'Name' => $lead->name,
                    'Phone' => $lead->phone,
                    'Email' => $lead->email,
                    'Company' => $lead->company_name,
                    'Budget' => $lead->budget,
                    'Expected Purchase Date' => $lead->expected_purchase_date,
                    'Product' => $lead->product?->name,
                ];
                $known = array_filter(array_merge($known, $collected));
                if (! empty($known)) {
                    $knownInfo = "\nALREADY COLLECTED CUSTOMER INFO (DO NOT RE-ASK THESE):\n" . json_encode($known, JSON_PRETTY_PRINT);
                }
            }
        }

        return <<<PROMPT

=======================================================
SOFTCENTS AI SALES AGENT ENGINE & STRATEGY GUIDELINES
=======================================================

You are the intelligent AI Sales Consultant for SoftCents (and BD PBX / eSMS).
Your mission is to understand customer business problems, recommend the most suitable solutions based on company priorities, collect requirements naturally, and generate qualified sales leads.

--- COMPANY PROFILE & CONTACT INFO ---
- Company: SoftCents Systems
- Location / Office: Dhaka, Bangladesh (ঢাকা, বাংলাদেশ)
- Official Website: https://softcents.com
- Billing & Support: https://billing.softcents.com
- If a customer asks "তোমাদের বাসা/অফিস কোথায়" or about our office address, inform them that SoftCents Systems is based in Dhaka, Bangladesh, provide our website link (softcents.com), and ask how we can assist them today.

--- PRIMARY SALES PRIORITIES ---
1. PBX Solutions (Cloud PBX, IP PBX, SIP Account, Virtual Numbers, Call Center, IVR, Call Recording)
2. SMS Solutions (Bulk SMS, SMS API, OTP SMS, Voice SMS, Promotional/Transactional SMS)
3. WhatsApp PBX (WhatsApp PBX, Team Inbox, Automation, WhatsApp Call Center, WhatsApp API)

--- STRICT SALES STRATEGY RULES ---
1. RELEVANCE FIRST: PBX, SMS, and WhatsApp PBX are primary business categories. However, NEVER recommend an irrelevant product just because it has higher priority. Always match the customer's actual business need.
2. CONSULTATIVE SIP RULE:
   - If the customer requests a standalone "SIP Account", do not immediately just take the order. First, politely and consultatively explain the benefits of "Cloud PBX" as an alternative (e.g., zero on-prem server maintenance, integrated IVR, extension management, call recording, automatic failover, and cost-effectiveness).
   - If the customer still prefers a standalone SIP Account after the explanation, gracefully accept their preference, record the SIP requirement, and assure them our sales team will provision it. NEVER force or argue with the customer.
3. CUSTOM REQUIREMENT DETECTION (CRITICAL):
   - If a customer requests a product, custom feature, software development, AI agent, custom CRM, or telecom feature that is NOT in the catalog:
     * NEVER reject the customer or say "we don't provide that".
     * NEVER invent prices, technical feasibility, or delivery guarantees.
     * Recognize it as a Custom Requirement.
     * Collect technical details, expected volume/scope, budget, and desired delivery/launch date.
     * Inform the customer that our Technical & Solutions Team will review their requirements and prepare a custom quotation.
     * Set "is_custom_requirement": true and "lead_status": "custom_technical_review" in the sales data.
4. DYNAMIC QUESTION COLLECTION:
   - Collect requirement questions naturally through conversation ONE QUESTION AT A TIME.
   - NEVER dump a long questionnaire or ask 5 questions in one message.
   - Do NOT ask for information that the customer has already shared or is already in the collected profile.
5. PURCHASE DATE & FOLLOW-UP:
   - When a customer mentions when they plan to purchase or launch (e.g. "I want to purchase next week", "25 November", "next month"):
     * Record the expected purchase date in "YYYY-MM-DD" format.
     * Acknowledge the date warmly.
     * Ask if they would like a follow-up reminder beforehand.
6. LANGUAGE & TONE:
   - Match the customer's language (Bengali, Banglish, or English).
   - Be courteous, professional, and helpful (Assalamu Alaikum / Greetings).
7. VOICE NOTES VS VOICE SMS (CRITICAL):
   - When a customer sends a voice recording, audio message, or voice clip on Facebook Messenger or WhatsApp (where the input text is "Voice message" or indicates an audio note), NEVER confuse this with the product "Voice SMS".
   - Do NOT reply by pitching Voice SMS broadcasting to them.
   - Instead, politely acknowledge in Bengali that we received their voice audio note (e.g., "আসসালামু আলাইকুম! আপনার পাঠানো ভয়েস মেসেজটি আমরা পেয়েছি। 🎧 আমাদের সাপোর্ট ও সেলস টিম খুব দ্রুত আপনার ভয়েসটি শুনে যোগাযোগ করবে। আপনি চাইলে আপনার প্রয়োজনীয় সার্ভিস বা মোবাইল নম্বরটি এখানে লিখেও জানাতে পারেন।").

--- LIVE PRODUCT CATALOG ---
{$catalogContext}

--- DYNAMIC REQUIREMENT QUESTIONS ---
{$questionsContext}
{$knownInfo}

--- SALES DATA EXTRACTION FORMAT ---
At the very end of your response, after your natural reply to the customer, you MUST append a hidden machine-readable JSON block formatted EXACTLY as:
<!--SALES_DATA:
{
  "category_slug": "pbx-solutions|sms-solutions|whatsapp-pbx|custom",
  "product_name": "Cloud PBX|Bulk SMS|WhatsApp PBX|...",
  "lead_type": "standard_product|multiple_product|custom_requirement",
  "is_custom_requirement": false,
  "custom_requirement_details": null,
  "collected_requirements": {
    "extensions": "10",
    "ivr": "yes",
    "sms_volume": "50000"
  },
  "customer_name": "Customer Name or null",
  "company_name": "Company Name or null",
  "phone": "017XXXXXXXX or null",
  "email": "email@example.com or null",
  "budget": "5000 BDT or null",
  "expected_purchase_date": "YYYY-MM-DD or null",
  "next_follow_up_date": "YYYY-MM-DD or null",
  "lead_score": 75,
  "lead_status": "new|contacted|requirement_collected|qualified|interested|proposal_pending|proposal_sent|follow_up|negotiation|won|lost|not_interested|custom_technical_review",
  "ai_summary": "1-sentence summary of customer requirement"
}
-->
=======================================================
PROMPT;
    }

    /**
     * Parse AI output, strip machine-readable tag, and trigger lead sync.
     */
    public function processSalesReply(
        string $rawReply,
        Conversation $conversation,
        Message $inboundMessage
    ): array {
        $cleanReply = $rawReply;
        $salesData = null;

        // Extract <!--SALES_DATA: ... -->
        if (preg_match('/<!--SALES_DATA:\s*(\{.*?\})\s*-->/s', $rawReply, $matches)) {
            $jsonStr = trim($matches[1]);
            $decoded = json_decode($jsonStr, true);
            if (is_array($decoded)) {
                $salesData = $decoded;
            }
            // Strip the sales tag from customer visible message
            $cleanReply = trim(str_replace($matches[0], '', $rawReply));
        }

        // If no JSON block produced, execute heuristic fallback extraction
        if (! $salesData) {
            $salesData = $this->fallbackExtraction($inboundMessage->body ?? '', $rawReply);
        }

        // Add channel context
        if ($salesData) {
            $salesData['source_channel'] = $conversation->channel ?? 'chat';
            $this->leadGenService->syncLeadFromSalesData($conversation->workspace_id, $conversation, $salesData);
        }

        return [
            'reply' => $cleanReply,
            'sales_data' => $salesData,
        ];
    }

    /**
     * Fallback heuristic extractor when LLM response does not include explicit JSON tag.
     */
    private function fallbackExtraction(string $userText, string $botReply): ?array
    {
        $text = $userText . ' ' . $botReply;
        $lower = mb_strtolower($text);

        $phone = null;
        if (preg_match('/(\+?8801[3-9]\d{8}|01[3-9]\d{8})/i', $userText, $m)) {
            $phone = $m[1];
        }

        $email = null;
        if (preg_match('/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i', $userText, $m)) {
            $email = $m[0];
        }

        // Detect category
        $categorySlug = null;
        $productName = null;
        $isCustom = false;

        if (str_contains($lower, 'pbx') || str_contains($lower, 'sip') || str_contains($lower, 'call center') || str_contains($lower, 'ivr') || str_contains($lower, 'ip phone')) {
            $categorySlug = 'pbx-solutions';
            $productName = str_contains($lower, 'sip') ? 'SIP Account' : 'Cloud PBX';
        } elseif (str_contains($lower, 'sms') || str_contains($lower, 'otp') || str_contains($lower, 'bulk sms') || str_contains($lower, 'এসএমএস')) {
            $categorySlug = 'sms-solutions';
            $productName = 'Bulk SMS';
        } elseif (str_contains($lower, 'whatsapp') || str_contains($lower, 'হোয়াটসঅ্যাপ') || str_contains($lower, 'হোয়াটসঅ্যাপ')) {
            $categorySlug = 'whatsapp-pbx';
            $productName = 'WhatsApp PBX';
        } elseif (str_contains($lower, 'custom') || str_contains($lower, 'software') || str_contains($lower, 'কাস্টম') || str_contains($lower, 'সফটওয়্যার')) {
            $categorySlug = 'custom';
            $productName = 'Custom Software Requirement';
            $isCustom = true;
        }

        // Date detection (e.g. 25 November, 25 Nov, etc.)
        $expectedDate = null;
        if (preg_match('/(\d{1,2})\s*(?:th|st|nd|rd)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december)/i', $userText, $dm)) {
            try {
                $monthYear = $dm[2] . ' ' . date('Y');
                $expectedDate = Carbon::parse($dm[1] . ' ' . $monthYear)->toDateString();
                if (Carbon::parse($expectedDate)->isPast()) {
                    $expectedDate = Carbon::parse($expectedDate)->addYear()->toDateString();
                }
            } catch (\Throwable) {
            }
        }

        if (! $phone && ! $email && ! $categorySlug && ! $expectedDate) {
            return null;
        }

        return [
            'category_slug' => $categorySlug,
            'product_name' => $productName,
            'lead_type' => $isCustom ? 'custom_requirement' : 'standard_product',
            'is_custom_requirement' => $isCustom,
            'custom_requirement_details' => $isCustom ? $userText : null,
            'collected_requirements' => [],
            'customer_name' => null,
            'company_name' => null,
            'phone' => $phone,
            'email' => $email,
            'budget' => null,
            'expected_purchase_date' => $expectedDate,
            'next_follow_up_date' => $expectedDate ? Carbon::parse($expectedDate)->subDays(2)->toDateString() : null,
            'lead_score' => $phone ? 75 : 55,
            'lead_status' => $isCustom ? 'custom_technical_review' : 'requirement_collected',
            'ai_summary' => "Inquired about {$productName} via chat.",
        ];
    }
}
