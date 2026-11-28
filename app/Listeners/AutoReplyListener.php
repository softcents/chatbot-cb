<?php

namespace App\Listeners;

use App\Events\MessageReceived;
use App\Events\MessageSent;
use App\Models\User;
use App\Modules\AI\Models\AiChatbot;
use App\Modules\AI\Services\ChatbotRunner;
use App\Modules\Shared\Models\Conversation;
use App\Modules\Shared\Models\Message;
use App\Modules\Shared\Services\ChannelManager;
use App\Modules\Whatsapp\Models\WhatsappAutoReply;
use App\Notifications\ConversationHandoverNotification;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

/**
 * Phrases that trigger AI-to-human handover.
 * Case-insensitive substring matching.
 */
const HANDOVER_PHRASES = [
    'talk to human', 'talk to agent', 'speak to agent', 'speak to human',
    'human please', 'real person', 'live agent', 'live support',
    'need a human', 'connect me to', 'transfer me',
];

class AutoReplyListener
{
    public function __construct(
        private readonly ChatbotRunner $runner,
        private readonly ChannelManager $channelManager,
    ) {}

    public function handle(MessageReceived $event): void
    {
        $msgId = $event->message->id ?? null;

        // Deduplication: ensure we never auto-reply twice for the same inbound message.
        // Using an atomic cache lock prevents races when webhooks are delivered in parallel.
        if ($msgId && ! Cache::add("auto_reply_lock:{$msgId}", 1, 60)) {
            return;
        }

        try {
            $this->process($event);
        } catch (\Throwable $e) {
            Log::error('AutoReplyListener unhandled exception', [
                'message_id' => $msgId,
                'error' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
        }
    }

    private function process(MessageReceived $event): void
    {
        $message = $event->message;

        if ($message->direction !== 'in') {
            return;
        }

        $conversation = $message->conversation;
        $channelAccount = $conversation?->channelAccount;

        if (! $channelAccount) {
            return;
        }

        if (($conversation->assigned_to ?? 'bot') === 'human') {
            return;
        }

        // ── 1. Keyword / trigger auto-reply rules (always run, no chatbot required) ──
        $autoReply = $this->findMatchingAutoReply(
            $conversation->workspace_id,
            $channelAccount->id,
            $message,
            $conversation,
            $message->channel,
        );

        if ($autoReply) {
            $this->dispatchAutoReply($autoReply, $message, $conversation);

            return;
        }

        // ── 2. Handover phrase detection ─────────────────────────────────────
        $body = strtolower($message->body ?? '');
        foreach (HANDOVER_PHRASES as $phrase) {
            if (str_contains($body, $phrase)) {
                $this->triggerHandover($conversation, 'user_request');

                return;
            }
        }

        // ── 2.5 Audio / Voice Message (Voice Note) transcription & handling ──
        $isAudioVoice = ($message->type === 'audio')
            || (trim($body) === 'voice message')
            || (str_contains($body, '🎤 audio'))
            || (str_contains($body, 'audio clip'))
            || (str_contains($body, 'audioclip-'));

        if ($isAudioVoice) {
            $transcription = $message->payload['transcription'] ?? null;
            if (empty($transcription)) {
                $audioMediaUrl = $message->payload['preview_url'] ?? ($message->payload['link'] ?? null);
                if ($audioMediaUrl) {
                    try {
                        $stt = app(\App\Modules\AI\Services\SpeechToTextService::class);
                        $transcription = $stt->transcribe($audioMediaUrl);
                    } catch (\Throwable $sttErr) {
                        Log::warning('AutoReplyListener STT transcription failed: ' . $sttErr->getMessage());
                    }
                }
            }

            if (! empty($transcription)) {
                $message->update([
                    'body' => $transcription,
                    'payload' => array_merge($message->payload ?? [], [
                        'transcription' => $transcription,
                        'is_voice_record' => true,
                    ]),
                ]);
                $body = strtolower($transcription);

                // Log lead activity for transcribed voice message
                if (class_exists(\App\Modules\Leads\Models\Lead::class)) {
                    $lead = \App\Modules\Leads\Models\Lead::where('conversation_id', $conversation->id)->first();
                    if ($lead) {
                        \App\Modules\Leads\Models\LeadActivity::create([
                            'workspace_id' => $conversation->workspace_id,
                            'lead_id' => $lead->id,
                            'type' => 'note',
                            'body' => 'Voice message transcribed by Whisper: "' . $transcription . '"',
                            'occurred_at' => now(),
                        ]);
                    }
                }

                // Proceed to AI Chatbot section below so AI can answer the customer's voice inquiry!
            } else {
                $contactName = $conversation->contact?->first_name ? $conversation->contact->first_name . ' ভাই' : '';
                $greeting = $contactName ? "আসসালামু আলাইকুম {$contactName}!" : "আসসালামু আলাইকুম!";

                $voiceReply = "{$greeting} আপনার পাঠানো ভয়েস রেকর্ডটি আমরা পেয়েছি। 🎧\n\nআমাদের সাপোর্ট ও সেলস টিম খুব দ্রুত আপনার ভয়েসটি শুনে বিস্তারিত তথ্য বা অফার নিয়ে যোগাযোগ করবে।\n\nজরুরি প্রয়োজনে বা দ্রুত অফার জানতে আপনার রিকোয়ারমেন্ট অথবা মোবাইল নম্বরটি এখানে লিখে পাঠাতে পারেন।";

                $botMessage = Message::create([
                    'conversation_id' => $conversation->id,
                    'direction' => 'out',
                    'channel' => $message->channel,
                    'type' => 'text',
                    'body' => $voiceReply,
                    'payload' => [],
                    'status' => 'queued',
                    'sent_by' => 'bot',
                    'sent_at' => now(),
                ]);

                try {
                    $driver = $this->channelManager->driver($message->channel);
                    $providerId = $driver->send($botMessage);
                    $botMessage->update(['status' => 'sent', 'provider_message_id' => $providerId]);
                } catch (\Throwable $sendErr) {
                    $botMessage->update(['status' => 'failed', 'error_json' => ['message' => $sendErr->getMessage()]]);
                    Log::warning('AutoReplyListener audio voice reply send failed', ['error' => $sendErr->getMessage()]);
                }

                $conversation->update(['last_message_at' => now()]);
                $botMessage->load('conversation');
                MessageSent::dispatch($botMessage);

                // Log activity on Lead
                if (class_exists(\App\Modules\Leads\Models\Lead::class)) {
                    $lead = \App\Modules\Leads\Models\Lead::where('conversation_id', $conversation->id)->first();
                    if ($lead) {
                        \App\Modules\Leads\Models\LeadActivity::create([
                            'workspace_id' => $conversation->workspace_id,
                            'lead_id' => $lead->id,
                            'type' => 'note',
                            'body' => 'Customer sent a voice message (audio) on ' . $message->channel . '. Auto-acknowledged by AI.',
                            'occurred_at' => now(),
                        ]);
                    }
                }

                return;
            }
        }

        // ── 3. AI chatbot (only if one is linked to this channel account) ─────
        $chatbotId = $channelAccount->meta_json['ai_chatbot_id'] ?? null;
        if (! $chatbotId) {
            return;
        }

        $chatbot = AiChatbot::find($chatbotId);
        if (! $chatbot || ! $chatbot->enabled) {
            return;
        }

        if ($chatbot->workspace_id !== $conversation->workspace_id) {
            return;
        }

        try {
            $reply = $this->runner->run($chatbot, $message);
            if ($reply === null) {
                return;
            }


            // ── Extract embedded image if present in the AI reply ──
            $extractedImageUrl = null;
            if (preg_match('/!\[.*?\]\((https?:\/\/[^\s\)]+)\)/i', $reply, $imgMatch)) {
                $extractedImageUrl = $imgMatch[1];
                $reply = trim(str_replace($imgMatch[0], '', $reply));
            } elseif (preg_match('/\[IMAGE:\s*(https?:\/\/[^\s\]]+)\]/i', $reply, $imgMatch)) {
                $extractedImageUrl = $imgMatch[1];
                $reply = trim(str_replace($imgMatch[0], '', $reply));
            }

            // Strip any markdown asterisks / bolding (* and **) before saving or sending
            $reply = preg_replace('/\*\*([^*]+)\*\*/u', '$1', $reply);
            $reply = preg_replace('/\*([^*]+)\*/u', '$1', $reply);
            $reply = trim(str_replace('*', '', $reply));

            $botMessage = Message::create([
                'conversation_id' => $conversation->id,
                'direction' => 'out',
                'channel' => $message->channel,
                'type' => 'text',
                'body' => $reply,
                'payload' => [],
                'status' => 'queued',
                'sent_by' => 'bot',
                'sent_at' => now(),
            ]);

            try {
                $driver = $this->channelManager->driver($message->channel);
                $providerId = $driver->send($botMessage);
                $botMessage->update(['status' => 'sent', 'provider_message_id' => $providerId]);
            } catch (\Throwable $sendErr) {
                $botMessage->update(['status' => 'failed', 'error_json' => ['message' => $sendErr->getMessage()]]);
                Log::warning('AutoReplyListener AI chatbot send failed', [
                    'message_id' => $botMessage->id,
                    'channel' => $message->channel,
                    'error' => $sendErr->getMessage(),
                ]);
            }

            $conversation->update(['last_message_at' => now()]);
            $botMessage->load('conversation');
            MessageSent::dispatch($botMessage);

            // ── Send photo attachment if configured or requested ──
            $photoToSend = $extractedImageUrl;
            if (! $photoToSend && ! empty($chatbot->media_url)) {
                $userText = mb_strtolower($message->body ?? '');
                $trigger = $chatbot->media_trigger ?? 'on_demand';

                $shouldSend = match ($trigger) {
                    'always' => true,
                    'welcome' => $conversation->messages()->count() <= 3,
                    default => (bool) preg_match('/(photo|image|pic|picture|ছবি|ফটো|পিক|ক্যাটালগ|catalog|দাম|price|রেট|rate|খরচ|cost|brochure|details|প্যাকেজ|package|লিস্ট|list|অফার|offer)/iu', $userText),
                };

                if ($shouldSend) {
                    $photoToSend = $chatbot->media_url;
                }
            }

            if ($photoToSend) {
                try {
                    $photoMessage = Message::create([
                        'conversation_id' => $conversation->id,
                        'direction' => 'out',
                        'channel' => $message->channel,
                        'type' => 'image',
                        'body' => 'Photo attachment',
                        'payload' => [
                            'url' => $photoToSend,
                            'caption' => '',
                        ],
                        'status' => 'queued',
                        'sent_by' => 'bot',
                        'sent_at' => now(),
                    ]);

                    $driver = $this->channelManager->driver($message->channel);
                    $photoProviderId = $driver->send($photoMessage);
                    $photoMessage->update(['status' => 'sent', 'provider_message_id' => $photoProviderId]);
                    $photoMessage->load('conversation');
                    MessageSent::dispatch($photoMessage);
                } catch (\Throwable $photoErr) {
                    Log::warning('AutoReplyListener AI photo send failed', [
                        'chatbot_id' => $chatbot->id,
                        'photo_url' => $photoToSend,
                        'error' => $photoErr->getMessage(),
                    ]);
                }
            }
        } catch (\Throwable $e) {
            Log::error('AutoReplyListener AI chatbot run failed', [
                'message_id' => $message->id,
                'chatbot_id' => $chatbotId,
                'error' => $e->getMessage(),
            ]);
        }
    }

    private function findMatchingAutoReply(
        int $workspaceId,
        int $channelAccountId,
        Message $message,
        Conversation $conversation,
        string $channel = 'whatsapp',
    ): ?WhatsappAutoReply {
        $rules = WhatsappAutoReply::where('workspace_id', $workspaceId)
            ->where('enabled', true)
            ->where(function ($q) use ($channelAccountId, $channel) {
                // Global rules (no channel account) only apply to WhatsApp
                if ($channel === 'whatsapp') {
                    $q->whereNull('channel_account_id')
                        ->orWhere('channel_account_id', $channelAccountId);
                } else {
                    $q->where('channel_account_id', $channelAccountId);
                }
            })
            ->orderBy('priority')
            ->get();

        $body = $message->body ?? '';
        $isFirstMessage = $conversation->messages()->count() === 1;

        foreach ($rules as $rule) {
            $matched = match ($rule->trigger_type) {
                'keyword' => $rule->matchesMessage($body),
                'welcome' => $isFirstMessage,
                'away' => $this->isOutsideSchedule($rule->schedule_json),
                'out_of_hours' => $this->isOutsideSchedule($rule->schedule_json),
                default => false,
            };
            if ($matched) {
                return $rule;
            }
        }

        return null;
    }

    private function dispatchAutoReply(WhatsappAutoReply $rule, Message $inbound, Conversation $conversation): void
    {
        $payload = $rule->payload_json ?? [];

        [$type, $body, $msgPayload] = match ($rule->response_kind) {
            'template' => [
                'template',
                $payload['template_name'] ?? '',
                ['template' => [
                    'name' => $payload['template_name'] ?? '',
                    'language' => $payload['language'] ?? 'en',
                    'components' => $payload['components'] ?? [],
                ]],
            ],
            'media' => [
                $payload['media_type'] ?? 'image',
                $payload['caption'] ?? '(media)',
                $payload,
            ],
            default => ['text', $payload['text'] ?? '', null],
        };

        if (empty($body) && $type === 'text') {
            return;
        }

        try {
            $botMessage = Message::create([
                'conversation_id' => $conversation->id,
                'direction' => 'out',
                'channel' => $inbound->channel,
                'type' => $type,
                'body' => $body,
                'payload' => $msgPayload ?? [],
                'status' => 'queued',
                'sent_by' => 'bot',
                'sent_at' => now(),
            ]);

            try {
                $driver = $this->channelManager->driver($inbound->channel);
                $providerId = $driver->send($botMessage);
                $botMessage->update(['status' => 'sent', 'provider_message_id' => $providerId]);
            } catch (\Throwable $sendErr) {
                $botMessage->update(['status' => 'failed', 'error_json' => ['message' => $sendErr->getMessage()]]);
                Log::warning('AutoReplyListener auto-reply send failed', [
                    'rule_id' => $rule->id,
                    'error' => $sendErr->getMessage(),
                ]);
            }

            $conversation->update(['last_message_at' => now()]);
            $botMessage->load('conversation');
            MessageSent::dispatch($botMessage);
        } catch (\Throwable $e) {
            Log::error('AutoReplyListener dispatchAutoReply failed', [
                'rule_id' => $rule->id,
                'error' => $e->getMessage(),
            ]);
        }
    }

    /**
     * Returns true when the current time falls OUTSIDE the defined business hours window.
     * schedule_json shape: { days: [1-5], start: "HH:MM", end: "HH:MM", timezone: "TZ" }
     * Days follow ISO-8601: 1=Monday … 7=Sunday.
     */
    private function isOutsideSchedule(?array $schedule): bool
    {
        if (empty($schedule)) {
            return false;
        }

        $timezone = $schedule['timezone'] ?? 'UTC';
        try {
            $now = Carbon::now(new \DateTimeZone($timezone));
        } catch (\Exception) {
            $now = Carbon::now();
        }

        $allowedDays = array_map('intval', $schedule['days'] ?? [1, 2, 3, 4, 5]);
        $dayOfWeek = $now->isoWeekday(); // 1=Mon … 7=Sun

        if (! in_array($dayOfWeek, $allowedDays, true)) {
            return true; // today is not a business day
        }

        $startParts = explode(':', $schedule['start'] ?? '09:00');
        $endParts = explode(':', $schedule['end'] ?? '18:00');

        $startMinutes = ((int) ($startParts[0] ?? 9)) * 60 + (int) ($startParts[1] ?? 0);
        $endMinutes = ((int) ($endParts[0] ?? 18)) * 60 + (int) ($endParts[1] ?? 0);
        $nowMinutes = $now->hour * 60 + $now->minute;

        return $nowMinutes < $startMinutes || $nowMinutes >= $endMinutes;
    }

    private function triggerHandover(Conversation $conversation, string $reason): void
    {
        $conversation->update([
            'assigned_to' => 'human',
            'handover_at' => now(),
        ]);

        // Notify all workspace members
        $members = User::where('workspace_id', $conversation->workspace_id)->get();
        foreach ($members as $member) {
            $member->notify(new ConversationHandoverNotification($conversation, $reason));
        }
    }
}
