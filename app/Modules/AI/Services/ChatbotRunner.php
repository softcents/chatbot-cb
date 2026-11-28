<?php

namespace App\Modules\AI\Services;

use App\Modules\AI\Models\AiChatbot;
use App\Modules\Shared\Models\Message;

class ChatbotRunner
{
    public function __construct(
        private LlmGateway $llmGateway,
        private EmbeddingStore $embedStore,
    ) {}

    public function run(AiChatbot $bot, Message $inboundMessage): ?string
    {
        if (! $bot->enabled) {
            return null;
        }

        $conversation = $inboundMessage->conversation;
        $body = $inboundMessage->body ?? '';
        $workspaceId = $conversation->workspace_id;

        // 1. Embed the user query
        $queryEmbedding = [];
        if ($bot->ai_kb_id) {
            try {
                $embeddings = $this->llmGateway->embed($workspaceId, [$body]);
                $queryEmbedding = $embeddings[0] ?? [];
            } catch (\Throwable) {
                // proceed without retrieval
            }
        }

        // 2. Retrieve top-k relevant chunks
        $contextChunks = [];
        if ($bot->ai_kb_id && ! empty($queryEmbedding)) {
            $results = $this->embedStore->search($bot->ai_kb_id, $queryEmbedding, $bot->max_context_chunks ?? 5);
            $contextChunks = array_column($results, 'chunk');
        }

        // 3. Build prompt
        $systemPrompt = $bot->system_prompt ?? 'You are a helpful assistant.';
        $systemPrompt .= "\n\nCRITICAL FORMATTING INSTRUCTION: Do NOT use any asterisks (*) or markdown bolding (**bold** or *italic*) anywhere in your reply. Facebook Messenger does not render markdown and displays raw asterisks to customers. Always write completely plain text without any asterisk (*) characters.";

        if (! empty($contextChunks)) {
            $context = implode("\n\n---\n\n", array_map(fn ($c) => $c->content, $contextChunks));
            $systemPrompt .= "\n\nRelevant context:\n".$context;
        }

        // Inject the customer's recent orders so the bot can answer "where is my order?".
        // Gated on a connected Ecommerce store; resolved lazily to avoid a hard
        // cross-module dependency (matches the CredentialResolver class_exists pattern).
        $orderSummary = $this->orderSummary($workspaceId, $conversation->contact_id);
        if ($orderSummary !== null) {
            $systemPrompt .= "\n\nUse this order information if the customer asks about their order status, shipping, or delivery:\n".$orderSummary;
        }

        if (! empty($bot->media_url)) {
            $systemPrompt .= "\n\nNote: You have an attached product/service photo/document available at: " . $bot->media_url . ". If the customer asks for a picture, photo, brochure, price list, or product image, politely tell them that you are sharing the photo/image.";
        }

        // Persistent Conversation Memory: Injects all established facts from the whole conversation
        // ensuring the AI never forgets district, upazila, union, dates, or service choices.
        $conversationMemory = $this->buildConversationMemory($conversation, $inboundMessage);
        if (! empty($conversationMemory)) {
            $systemPrompt .= "\n\n" . $conversationMemory;
        }

        // Load recent conversation turns as context (sanitized & strictly alternating)
        $history = $this->buildSanitizedTurns($conversation, $inboundMessage);

        $transcription = $inboundMessage->payload['transcription'] ?? null;
        $isAudioVoiceNote = ($inboundMessage->type === 'audio')
            || (trim(strtolower($body)) === 'voice message')
            || (str_contains(strtolower($body), '🎤 audio'));

        if (! empty($transcription)) {
            $userTurnContent = 'Customer voice audio inquiry [গ্রাহক অডিও ভয়েস রেকর্ডে বলেছেন]: "' . $transcription . '". (Note: This was spoken in Bengali voice and transcribed. Answer their inquiry directly, warmly, and helpfully in polite Bengali based on our company products and services.)';
        } elseif ($isAudioVoiceNote) {
            $userTurnContent = 'The customer just sent a voice recording / audio note on Facebook Messenger. Do NOT pitch Voice SMS broadcasting. Reply politely in Bengali (আসসালামু আলাইকুম) acknowledging that we received their voice record (ভয়েস রেকর্ডটি পেয়েছি), our sales/support team will listen and assist promptly, and invite them to write their requirement or leave a phone number.';
        } else {
            $userTurnContent = 'A prospective client sent this inquiry: "' . $body . '". Please answer their inquiry directly, helpfully, and politely in Bengali according to our guidelines.';
        }

        $messages = array_merge(
            [['role' => 'system', 'content' => $systemPrompt]],
            $history,
            [['role' => 'user', 'content' => $userTurnContent]],
        );

        // 4. Call LLM
        try {
            $response = $this->llmGateway->chat(
                $workspaceId,
                $messages,
                ['max_tokens' => 512],
                $bot->id,
                $conversation->id,
            );

            return $this->stripMarkdownStars($response->content ?? '');
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('ChatbotRunner LLM call failed: ' . $e->getMessage(), [
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);

            // Fallback message to customer
            $fallback = trim($bot->fallback_reply ?? '');
            if (empty($fallback) || mb_strlen($fallback) > 500 || str_starts_with($fallback, '#')) {
                $fallback = 'ধন্যবাদ! আপনার বার্তাটি আমরা পেয়েছি। আমাদের প্রতিনিধি খুব শীঘ্রই আপনার সাথে যোগাযোগ করবেন। যেকোনো জরুরি প্রয়োজনে কল করতে পারেন: 09617777121';
            }

            return $this->stripMarkdownStars($fallback);
        }
    }

    private function stripMarkdownStars(string $text): string
    {
        $cleaned = preg_replace('/\*\*([^*]+)\*\*/u', '$1', $text);
        $cleaned = preg_replace('/\*([^*]+)\*/u', '$1', $cleaned);
        return trim(str_replace('*', '', $cleaned));
    }

    /**
     * Sanitize history so:
     * 1. It only includes strictly prior messages (< current message ID).
     * 2. It never starts with an 'assistant' message immediately after 'system'.
     * 3. Consecutive turns with the same role are merged, guaranteeing strictly alternating user/assistant turns.
     * 4. Includes up to 60 recent messages so the full conversation flow is kept intact.
     */
    private function buildSanitizedTurns(\App\Modules\Shared\Models\Conversation $conversation, Message $inboundMessage): array
    {
        $query = $conversation->messages()
            ->whereIn('type', ['text', 'template', 'audio']);

        if (! empty($inboundMessage->id)) {
            $query->where('id', '<', $inboundMessage->id);
        }

        $recentMessages = $query
            ->latest('id')
            ->take(60)
            ->get()
            ->reverse();

        $turns = [];
        foreach ($recentMessages as $m) {
            $rawBody = trim($m->body ?? '');
            $isAudioTurn = ($m->type === 'audio')
                || (strtolower($rawBody) === 'voice message')
                || (str_contains(strtolower($rawBody), '🎤 audio'));
            $content = $isAudioTurn ? 'Customer sent a voice recording' : $rawBody;
            if ($content === '') {
                continue;
            }
            $role = $m->direction === 'out' ? 'assistant' : 'user';

            // Ensure the conversation history starts with a user turn
            if (empty($turns) && $role === 'assistant') {
                continue;
            }

            // Merge consecutive same-role messages
            if (! empty($turns) && end($turns)['role'] === $role) {
                $last = array_pop($turns);
                $turns[] = [
                    'role' => $role,
                    'content' => $last['content'] . "\n" . $content,
                ];
                continue;
            }

            $turns[] = [
                'role' => $role,
                'content' => $content,
            ];
        }

        // If the last history turn is a user turn, drop it so the final inbound user turn is the active user turn
        if (! empty($turns) && end($turns)['role'] === 'user') {
            array_pop($turns);
        }

        return $turns;
    }

    /**
     * Build persistent conversation memory across ALL messages in the conversation,
     * ensuring established facts (location, service, dates, lead info) are NEVER forgotten
     * or re-asked regardless of how long the chat becomes.
     */
    private function buildConversationMemory(\App\Modules\Shared\Models\Conversation $conversation, Message $inboundMessage): string
    {
        $contact = $conversation->contact;
        $allMsgs = $conversation->messages()
            ->whereIn('type', ['text', 'template', 'audio'])
            ->orderBy('id')
            ->get();

        $facts = [];

        // 1. Contact profile
        if ($contact && ! empty($contact->full_name)) {
            $facts[] = "গ্রাহকের নাম: {$contact->full_name}";
        }
        if ($contact && ! empty($contact->phone_e164)) {
            $facts[] = "গ্রাহকের ফোন নম্বর: {$contact->phone_e164}";
        }

        // 2. Lead record if present
        $leadModel = '\App\Modules\Leads\Models\Lead';
        if (class_exists($leadModel)) {
            $lead = $leadModel::where('conversation_id', $conversation->id)->first();
            if ($lead) {
                if (! empty($lead->phone)) {
                    $facts[] = "লিড ফোন নম্বর: {$lead->phone}";
                }
                if (! empty($lead->collected_requirements)) {
                    foreach ($lead->collected_requirements as $k => $v) {
                        if (is_scalar($v) && ! empty($v)) {
                            $facts[] = "সংরক্ষিত রিকোয়ারমেন্ট ({$k}): {$v}";
                        }
                    }
                }
                if (! empty($lead->ai_summary)) {
                    $facts[] = "লিড সামারি: {$lead->ai_summary}";
                }
            }
        }

        // 3. Scan full conversation history for phone numbers
        $fullText = $allMsgs->pluck('body')->filter()->implode(' ');

        // BD mobile phone number
        if (preg_match('/(01[3-9]\d{8})/', $fullText, $m)) {
            $facts[] = "গ্রাহকের মোবাইল নম্বর: {$m[1]}";
        }

        if (empty($facts)) {
            return '';
        }

        $factsStr = implode("\n- ", array_unique($facts));

        return <<<MEMORY

======================================================================
### CONVERSATION PROFILE & ESTABLISHED FACTS:
- {$factsStr}

### STRICT GUIDELINES (গুরুত্বপূর্ণ নিয়ম):
1. পূর্ববর্তী কথোপকথন লক্ষ্য করুন। কাস্টমার ইতোমধ্যে যেসব তথ্য দিয়েছেন, সেগুলো আবার জিজ্ঞেস করবেন না।
2. গ্রাহক যখন সাধারণভাবে "SMS need", "SMS লাগবে", "SMS দরকার" ইত্যাদি লিখবেন, তখন কোনো মনগড়া বা অতিরিক্ত অনুমান না করে সরাসরি জানতে চাইবেন:
   "আপনার কোন ধরনের SMS প্রয়োজন—Text SMS নাকি Voice SMS? আর আপনি কি নিজের নম্বরের তালিকায় পাঠাবেন নাকি এলাকাভিত্তিক (Area Wise) নম্বর প্রয়োজন?"
3. Masking বা Non-Masking SMS যেহেতু ব্যবসার জন্য সারাজীবন নিয়মিত চলে, তাই এককালীন পরিমাণের বদলে সবসময় মাসিক চাহিদা জানতে চাইবেন:
   "প্রতি মাসে আপনার আনুমানিক কতটি SMS প্রয়োজন হতে পারে?"
4. কাস্টমারকে একনাগাড়ে জেরা করবেন না। ছোট, প্রাসঙ্গিক বাক্যে স্পষ্ট উত্তর দিন।
======================================================================
MEMORY;
    }

    /**
     * Build a short summary of the contact's recent orders, or null when the
     * Ecommerce module is absent / no store is connected / no orders exist.
     */
    private function orderSummary(int $workspaceId, ?int $contactId): ?string
    {
        $storeModel = 'App\Modules\Ecommerce\Models\EcommerceStore';
        $orderModel = 'App\Modules\Ecommerce\Models\EcommerceOrder';

        if (! $contactId || ! class_exists($storeModel) || ! class_exists($orderModel)) {
            return null;
        }

        $hasStore = $storeModel::where('workspace_id', $workspaceId)
            ->where('status', 'connected')
            ->exists();
        if (! $hasStore) {
            return null;
        }

        $orders = $orderModel::where('workspace_id', $workspaceId)
            ->where('contact_id', $contactId)
            ->latest('placed_at')
            ->take(3)
            ->get();

        if ($orders->isEmpty()) {
            return null;
        }

        return $orders->map(function ($o) {
            $parts = ['Order '.($o->number ?: $o->external_order_id)];
            if ($o->fulfillment_status) {
                $parts[] = 'status: '.$o->fulfillment_status;
            }
            $parts[] = 'total: '.$o->currency.' '.$o->total;
            if ($o->tracking_url) {
                $parts[] = 'tracking: '.$o->tracking_url;
            }
            if ($o->placed_at) {
                $parts[] = 'placed: '.$o->placed_at->toDateString();
            }

            return '- '.implode(', ', $parts);
        })->implode("\n");
    }

    /**
     * API-friendly variant: run the chatbot with a plain text message.
     * Does not require an existing Message/Conversation model.
     *
     * @param  array  $history  Array of {role, content} prior turns (optional)
     * @return array{reply: string|null, tokens_used: int}
     */
    public function runForApi(AiChatbot $bot, string $message, int $workspaceId, array $history = []): array
    {
        // 1. Embed the user query for RAG
        $queryEmbedding = [];
        if ($bot->ai_kb_id) {
            try {
                $embeddings = $this->llmGateway->embed($workspaceId, [$message]);
                $queryEmbedding = $embeddings[0] ?? [];
            } catch (\Throwable) {
            }
        }

        // 2. Retrieve top-k relevant chunks
        $contextChunks = [];
        if ($bot->ai_kb_id && ! empty($queryEmbedding)) {
            $results = $this->embedStore->search($bot->ai_kb_id, $queryEmbedding, $bot->max_context_chunks ?? 5);
            $contextChunks = array_column($results, 'chunk');
        }

        // 3. Build messages array
        $systemPrompt = $bot->system_prompt ?? 'You are a helpful assistant.';
        $systemPrompt .= "\n\nCRITICAL FORMATTING INSTRUCTION: Do NOT use any asterisks (*) or markdown bolding (**bold** or *italic*) anywhere in your reply. Facebook Messenger does not render markdown and displays raw asterisks to customers. Always write completely plain text without any asterisk (*) characters.";

        if (! empty($contextChunks)) {
            $context = implode("\n\n---\n\n", array_map(fn ($c) => $c->content, $contextChunks));
            $systemPrompt .= "\n\nRelevant context:\n".$context;
        }

        $messages = array_merge(
            [['role' => 'system', 'content' => $systemPrompt]],
            $history,
            [['role' => 'user', 'content' => 'Customer inquiry regarding business telecommunication and software services (PBX, SMS, WhatsApp): ' . $message]],
        );

        // 4. Call LLM
        try {
            $response = $this->llmGateway->chat(
                $workspaceId,
                $messages,
                ['max_tokens' => 512],
                $bot->id,
            );

            return [
                'reply' => $response->content,
                'tokens_used' => $response->promptTokens + $response->completionTokens,
            ];
        } catch (\Throwable) {
            return ['reply' => $bot->fallback_reply ?? null, 'tokens_used' => 0];
        }
    }

    /**
     * Generate an intelligent, polite private message reply for a Facebook Page comment.
     */
    public function generateCommentPrivateReply(\App\Modules\AI\Models\AiChatbot $bot, string $commentText, string $senderName): string
    {
        $analysis = $this->analyzeAndModerateComment($bot, $commentText, $senderName);
        return $analysis['private_reply'] ?? "হ্যালো {$senderName}! আমাদের পোস্টে কমেন্ট করার জন্য ধন্যবাদ। আপনি কি Non-Masking, Masking নাকি এরিয়াভিত্তিক SMS-এর রেট জানতে চান? অনুগ্রহ করে জানিয়ে সাহায্য করুন।";
    }

    /**
     * AI Social Media Comment Management:
     * Analyzes every incoming comment, classifies sentiment & intent into 4 categories:
     * 1. Positive Comments
     * 2. Negative Comments
     * 3. Neutral Comments
     * 4. Questions & Inquiries
     * Returns structured execution plan adhering strictly to company guidelines.
     */
    public function analyzeAndModerateComment(\App\Modules\AI\Models\AiChatbot $bot, string $commentText, string $senderName): array
    {
        $instruction = "You are an AI Social Media Comment Manager for SoftCents Systems.
Analyze the incoming comment and classify it into one of four categories:
1. negative (complaints, dissatisfaction, anger, reports of service problems or failed delivery)
2. positive (appreciation, satisfaction, praise, recommendation)
3. neutral (general statement, no clear sentiment or inquiry)
4. question (pricing inquiries, package info, how to buy, product/service questions)

CRITICAL RULES:
- If negative:
  * public_reply MUST be null (Do NOT reply publicly to negative comments).
  * private_reply: Send polite, empathetic private message in Bengali asking for details to resolve their issue.
  * should_delete_comment: true (to be executed ONLY after private message delivery is confirmed).
  * should_like_comment: false.
- If positive:
  * public_reply: Friendly, personalized thank you message in polite Bengali.
  * private_reply: null (Do not send unnecessary private messages).
  * should_delete_comment: false.
  * should_like_comment: true.
- If neutral:
  * public_reply: Polite response if relevant, or polite greeting in Bengali.
  * private_reply: null.
  * should_delete_comment: false.
  * should_like_comment: true.
- If question:
  * public_reply: Short public reply stating that detailed pricing/information has been sent to their inbox.
  * private_reply: Clear, accurate pricing/details according to SoftCents rates (Non-masking ৳০.২৫+VAT, Masking ৳০.৫০+VAT, Area-wise ৳০.৬০) and ask what they need.
  * should_delete_comment: false.
  * should_like_comment: true.

CRITICAL FORMATTING: Do NOT use any asterisks (*) or markdown bolding in replies.
Output strictly valid JSON matching this schema:
{
  \"category\": \"negative|positive|neutral|question\",
  \"reasoning\": \"string\",
  \"public_reply\": \"string or null\",
  \"private_reply\": \"string or null\",
  \"should_delete_comment\": boolean,
  \"should_like_comment\": boolean,
  \"escalate_to_human\": boolean
}";

        $messages = [
            ['role' => 'system', 'content' => $instruction],
            ['role' => 'user', 'content' => "Commenter Name: {$senderName}\nComment: \"{$commentText}\""],
        ];

        try {
            $resp = $this->llmGateway->chat(
                $bot->workspace_id,
                $messages,
                ['max_tokens' => 450],
                $bot->id,
                null
            );

            $raw = trim($resp->content ?? '');
            if (preg_match('/\{[\s\S]*\}/', $raw, $m)) {
                $decoded = json_decode($m[0], true);
                if (is_array($decoded) && isset($decoded['category'])) {
                    if (isset($decoded['public_reply']) && is_string($decoded['public_reply'])) {
                        $decoded['public_reply'] = $this->stripMarkdownStars($decoded['public_reply']);
                    }
                    if (isset($decoded['private_reply']) && is_string($decoded['private_reply'])) {
                        $decoded['private_reply'] = $this->stripMarkdownStars($decoded['private_reply']);
                    }
                    return $decoded;
                }
            }
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('analyzeAndModerateComment failed: ' . $e->getMessage());
        }

        // Fallback default
        return [
            'category' => 'question',
            'reasoning' => 'Fallback default',
            'public_reply' => 'ধন্যবাদ! আপনার ইনবক্সে বিস্তারিত তথ্য পাঠানো হয়েছে।',
            'private_reply' => "হ্যালো {$senderName}! আমাদের পোস্টে কমেন্ট করার জন্য ধন্যবাদ। আপনি কোন ধরনের SMS সার্ভিসের রেট জানতে চান? অনুগ্রহ করে জানিয়ে সাহায্য করুন।",
            'should_delete_comment' => false,
            'should_like_comment' => true,
            'escalate_to_human' => false,
        ];
    }
}
