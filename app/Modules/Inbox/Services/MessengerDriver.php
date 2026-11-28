<?php

namespace App\Modules\Inbox\Services;

use App\Events\ContactCreated;
use App\Events\MessageReceived;
use App\Modules\Shared\Contracts\ChannelDriverInterface;
use App\Modules\Shared\Models\ChannelAccount;
use App\Modules\Shared\Models\Contact;
use App\Modules\Shared\Models\Conversation;
use App\Modules\Shared\Models\Message;
use App\Modules\Shared\Services\ContactService;
use App\Services\WebhookIdempotencyService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class MessengerDriver implements ChannelDriverInterface
{
    private const BASE = 'https://graph.facebook.com/v20.0';

    public function __construct(private ContactService $contactService) {}

    public function send(Message $message): string
    {
        $conv = $message->conversation;
        $channelAcct = $conv->channelAccount;
        $creds = $channelAcct?->credentials ?? [];
        $accessToken = $creds['page_access_token'] ?? '';

        if (! $accessToken) {
            throw new \RuntimeException('Messenger page access token not configured.');
        }

        $recipient = ['id' => $conv->external_thread_id];
        $payload = $message->payload ?? [];
        $mediaUrl = $payload['link'] ?? $payload['preview_url'] ?? null;

        // Audio voice messages
        if ($message->type === 'audio' && $mediaUrl) {
            return $this->postMessage($accessToken, $recipient, [
                'attachment' => ['type' => 'audio', 'payload' => ['url' => $mediaUrl, 'is_reusable' => true]],
            ]);
        }

        // Video messages
        if ($message->type === 'video' && $mediaUrl) {
            return $this->postMessage($accessToken, $recipient, [
                'attachment' => ['type' => 'video', 'payload' => ['url' => $mediaUrl, 'is_reusable' => true]],
            ]);
        }

        // Document / file messages
        if ($message->type === 'document' && $mediaUrl) {
            return $this->postMessage($accessToken, $recipient, [
                'attachment' => ['type' => 'file', 'payload' => ['url' => $mediaUrl, 'is_reusable' => true]],
            ]);
        }

        // Image messages (e.g. shared products): send the photo as an attachment,
        // then the caption as a follow-up — a Messenger attachment carries no text.
        if ($message->type === 'image' && $mediaUrl) {
            $messageId = $this->postMessage($accessToken, $recipient, [
                'attachment' => ['type' => 'image', 'payload' => ['url' => $mediaUrl, 'is_reusable' => true]],
            ]);
            if (! empty($message->body)) {
                $text = $this->stripMarkdownStars($message->body);
                if (mb_strlen($text) > 1900) {
                    $chunks = mb_str_split($text, 1900);
                    foreach ($chunks as $chunk) {
                        $this->postMessage($accessToken, $recipient, ['text' => $chunk]);
                    }
                } else {
                    $this->postMessage($accessToken, $recipient, ['text' => $text]);
                }
            }

            return $messageId;
        }

        $text = $this->stripMarkdownStars($message->body ?? '');
        if (mb_strlen($text) > 1900) {
            $chunks = mb_str_split($text, 1900);
            $lastId = '';
            foreach ($chunks as $chunk) {
                $lastId = $this->postMessage($accessToken, $recipient, ['text' => $chunk]);
            }
            return $lastId;
        }

        return $this->postMessage($accessToken, $recipient, ['text' => $text]);
    }

    private function stripMarkdownStars(string $text): string
    {
        $cleaned = preg_replace('/\*\*([^*]+)\*\*/u', '$1', $text);
        $cleaned = preg_replace('/\*([^*]+)\*/u', '$1', $cleaned);
        return trim(str_replace('*', '', $cleaned));
    }

    /**
     * POST a single message object to the Send API and return the message id.
     *
     * @param  array<string, mixed>  $recipient
     * @param  array<string, mixed>  $message
     */
    private function postMessage(string $accessToken, array $recipient, array $message): string
    {
        $resp = Http::withToken($accessToken)
            ->timeout(15)
            ->post(self::BASE.'/me/messages', [
                'recipient' => $recipient,
                'message' => $message,
                'messaging_type' => 'RESPONSE',
            ]);

        if (! $resp->successful()) {
            throw new \RuntimeException('Messenger send failed: '.$resp->body());
        }

        return $resp->json('message_id', '');
    }

    public function receiveWebhook(Request $request): array
    {
        return $this->processWebhookPayload($request->all());
    }

    public function processWebhookPayload(array $payload): array
    {
        $idempotency = app(WebhookIdempotencyService::class);
        $processed = [];

        $entries = $payload['entry'] ?? [];
        Log::info('Messenger webhook: processing payload', [
            'entry_count' => count($entries),
            'entry_ids' => collect($entries)->pluck('id')->filter()->values()->all(),
        ]);

        foreach ($entries as $entry) {
            $entryId = $entry['id'] ?? '';
            $events = $entry['messaging'] ?? [];

            Log::info('Messenger webhook: entry', [
                'entry_id' => $entryId,
                'messaging_count' => count($events),
            ]);

            foreach ($events as $event) {
                try {
                    if (! isset($event['message'])) {
                        Log::info('Messenger webhook: non-message event skipped', [
                            'entry_id' => $entryId,
                            'keys' => array_keys($event),
                        ]);

                        continue;
                    }

                    $isEcho = (bool) ($event['message']['is_echo'] ?? false);

                    $mid = $event['message']['mid'] ?? null;
                    if ($mid && ! $idempotency->isNewEvent('messenger', $mid)) {
                        Log::info('Messenger webhook: duplicate message skipped', ['mid' => $mid]);

                        continue;
                    }

                    $message = $isEcho
                        ? $this->processEchoMessage($entryId, $event)
                        : $this->processInboundMessage($entryId, $event);

                    if ($message !== null) {
                        $processed[] = $message;
                    }
                } catch (\Throwable $e) {
                    Log::error('Messenger webhook failed', [
                        'entry_id' => $entryId,
                        'error' => $e->getMessage(),
                    ]);
                }
            }

            // Process Facebook Page Post Comments (feed changes)
            $changes = $entry['changes'] ?? [];
            if (! empty($changes)) {
                $this->processPageFeedChanges($entryId, $changes, $processed);
            }
        }

        Log::info('Messenger webhook: done', ['processed_count' => count($processed)]);

        return $processed;
    }

    public function verifyCreds(): bool
    {
        return true;
    }

    /**
     * Handle Facebook Page Post comment events (field: feed, item: comment, verb: add)
     * Automatically sends a Private Message to the commenter's Messenger inbox
     * and replies publicly under the comment.
     */
    private function processPageFeedChanges(string $pageId, array $changes, array &$processed): void
    {
        $idempotency = app(WebhookIdempotencyService::class);

        $channelAccount = ChannelAccount::where('channel', 'messenger')
            ->whereJsonContains('meta_json->page_id', (string) $pageId)
            ->first();

        if (! $channelAccount) {
            Log::warning('Messenger webhook: feed change for unknown pageId', ['page_id' => $pageId]);
            return;
        }

        $accessToken = $channelAccount->credentials['page_access_token'] ?? null;
        if (! $accessToken) {
            Log::warning('Messenger webhook: no page_access_token for pageId', ['page_id' => $pageId]);
            return;
        }

        foreach ($changes as $change) {
            if (($change['field'] ?? '') !== 'feed') {
                continue;
            }

            $val = $change['value'] ?? [];
            if (($val['item'] ?? '') !== 'comment' || ($val['verb'] ?? '') !== 'add') {
                continue;
            }

            $commentId = $val['comment_id'] ?? null;
            $fromId = (string) ($val['from']['id'] ?? '');
            $fromName = trim($val['from']['name'] ?? 'Facebook User');
            $commentText = trim($val['message'] ?? '');

            // Skip comments made by the page itself
            if (! $commentId || $fromId === (string) $pageId) {
                continue;
            }

            // Deduplicate per comment_id
            if (! $idempotency->isNewEvent('meta_comment', $commentId)) {
                Log::info('Messenger webhook: duplicate comment skipped', ['comment_id' => $commentId]);
                continue;
            }

            Log::info('Messenger webhook: processing comment', [
                'page_id' => $pageId,
                'comment_id' => $commentId,
                'from_name' => $fromName,
                'comment_text' => $commentText,
            ]);

            // 1. Analyze and classify comment into 4 categories via AI
            $botId = $channelAccount->meta_json['ai_chatbot_id'] ?? null;
            $bot = $botId ? \App\Modules\AI\Models\AiChatbot::find($botId) : null;

            $analysis = [
                'category' => 'question',
                'reasoning' => 'Default fallback',
                'public_reply' => 'ধন্যবাদ! আপনার ইনবক্সে বিস্তারিত তথ্য পাঠানো হয়েছে।',
                'private_reply' => "হ্যালো {$fromName}! আমাদের পোস্টে কমেন্ট করার জন্য ধন্যবাদ। আপনি কি Non-Masking, Masking নাকি এরিয়াভিত্তিক SMS-এর রেট জানতে চান? অনুগ্রহ করে জানিয়ে সাহায্য করুন।",
                'should_delete_comment' => false,
                'should_like_comment' => true,
                'escalate_to_human' => false,
            ];

            if ($bot) {
                try {
                    $runner = app(\App\Modules\AI\Services\ChatbotRunner::class);
                    $analysis = $runner->analyzeAndModerateComment($bot, $commentText, $fromName);
                } catch (\Throwable $e) {
                    Log::warning('Failed analyzing comment with AI: ' . $e->getMessage());
                }
            }

            $category = $analysis['category'] ?? 'neutral';
            $publicReply = $analysis['public_reply'] ?? null;
            $privateReply = $analysis['private_reply'] ?? null;
            $shouldDelete = (bool) ($analysis['should_delete_comment'] ?? false);
            $shouldLike = (bool) ($analysis['should_like_comment'] ?? false);
            $privSentSuccess = false;

            Log::info('Messenger webhook: comment classified', [
                'comment_id' => $commentId,
                'category' => $category,
                'should_delete' => $shouldDelete,
                'has_private_reply' => ! empty($privateReply),
                'has_public_reply' => ! empty($publicReply),
            ]);

            // 2. Send Private Message to the commenter's Messenger inbox if private_reply is present
            $psid = null;
            $outboundMid = null;
            if (! empty($privateReply)) {
                try {
                    $privResp = Http::withToken($accessToken)
                        ->timeout(15)
                        ->post('https://graph.facebook.com/v21.0/me/messages', [
                            'recipient' => ['comment_id' => $commentId],
                            'message' => ['text' => $privateReply],
                        ]);

                    if ($privResp->successful()) {
                        $privSentSuccess = true;
                        $psid = (string) $privResp->json('recipient_id');
                        $outboundMid = (string) $privResp->json('message_id');
                        Log::info('Messenger webhook: private reply sent successfully', [
                            'comment_id' => $commentId,
                            'recipient_id' => $psid,
                            'message_id' => $outboundMid,
                        ]);
                    } else {
                        Log::error('Messenger webhook: private reply delivery failed', [
                            'comment_id' => $commentId,
                            'status' => $privResp->status(),
                            'body' => $privResp->body(),
                        ]);
                    }
                } catch (\Throwable $e) {
                    Log::error('Messenger webhook: private reply exception', ['error' => $e->getMessage()]);
                }
            }

            // 3. NEGATIVE COMMENT HANDLING (Rule 1 & 6):
            // "Negative Comment → Send Private Message → Confirm Successful Delivery → Delete Comment."
            // "Never delete a negative comment before successfully sending the private message."
            // "Do NOT reply publicly to the negative comment."
            if ($category === 'negative' && $shouldDelete) {
                if ($privSentSuccess) {
                    try {
                        $delResp = Http::withToken($accessToken)
                            ->timeout(10)
                            ->delete("https://graph.facebook.com/v21.0/{$commentId}");

                        if ($delResp->successful()) {
                            Log::info('Messenger webhook: negative comment successfully deleted after private reply confirmed', [
                                'comment_id' => $commentId,
                                'from_name' => $fromName,
                            ]);
                        } else {
                            // Fallback to hide comment if delete is not permitted
                            Log::warning('Messenger webhook: comment delete failed, attempting hide', [
                                'comment_id' => $commentId,
                                'body' => $delResp->body(),
                            ]);
                            Http::withToken($accessToken)
                                ->timeout(10)
                                ->post("https://graph.facebook.com/v21.0/{$commentId}", ['is_hidden' => true]);
                        }
                    } catch (\Throwable $delEx) {
                        Log::error('Messenger webhook: delete comment exception: ' . $delEx->getMessage());
                    }
                } else {
                    Log::warning('Messenger webhook: negative comment NOT deleted because private message was not confirmed delivered', [
                        'comment_id' => $commentId,
                    ]);
                }
            }

            // 4. POSITIVE / NEUTRAL / QUESTION PUBLIC REPLIES (Rule 2, 3, 4):
            // Only post public reply if NOT negative and public_reply is present
            if ($category !== 'negative' && ! empty($publicReply)) {
                try {
                    $pubResp = Http::withToken($accessToken)
                        ->timeout(15)
                        ->post("https://graph.facebook.com/v21.0/{$commentId}/comments", [
                            'message' => $publicReply,
                        ]);

                    if ($pubResp->successful()) {
                        Log::info('Messenger webhook: public comment reply posted', [
                            'comment_id' => $commentId,
                            'reply_id' => $pubResp->json('id'),
                        ]);
                    }
                } catch (\Throwable $pubEx) {
                    Log::warning('Messenger webhook: public reply exception: ' . $pubEx->getMessage());
                }
            }

            // 5. LIKE COMMENT (if instructed and not negative)
            if ($shouldLike && $category !== 'negative') {
                try {
                    Http::withToken($accessToken)
                        ->timeout(10)
                        ->post("https://graph.facebook.com/v21.0/{$commentId}/likes");
                } catch (\Throwable) {
                    // ignore
                }
            }

            // 6. Record in CRM & Inbox (Rule 7)
            if ($psid) {
                try {
                    $workspaceId = $channelAccount->workspace_id;
                    $contact = $this->resolveMessengerContact($workspaceId, $psid, $channelAccount);

                    $conversation = Conversation::firstOrCreate(
                        ['workspace_id' => $workspaceId, 'contact_id' => $contact->id, 'channel_account_id' => $channelAccount->id],
                        ['status' => 'open', 'external_thread_id' => $psid]
                    );

                    // Record initial customer comment
                    $categoryTag = strtoupper($category);
                    Message::create([
                        'conversation_id' => $conversation->id,
                        'direction' => 'in',
                        'channel' => 'messenger',
                        'type' => 'text',
                        'body' => "💬 [Post Comment - {$categoryTag}]: {$commentText}",
                        'status' => 'delivered',
                        'provider_message_id' => 'cmt_' . $commentId,
                        'sent_by' => 'human',
                        'sent_at' => now(),
                    ]);

                    // Record outbound private reply
                    if (! empty($privateReply)) {
                        $outMessage = Message::create([
                            'conversation_id' => $conversation->id,
                            'direction' => 'out',
                            'channel' => 'messenger',
                            'type' => 'text',
                            'body' => $privateReply,
                            'status' => 'sent',
                            'provider_message_id' => $outboundMid,
                            'sent_by' => 'bot',
                            'sent_at' => now(),
                        ]);

                        $processed[] = $outMessage;
                    }

                    $conversation->update(['last_message_at' => now(), 'status' => 'open']);
                } catch (\Throwable $dbEx) {
                    Log::warning('Messenger webhook: failed persisting comment conversation: ' . $dbEx->getMessage());
                }
            }
        }
    }

    private function processInboundMessage(string $pageId, array $event): ?Message
    {
        $senderId = $event['sender']['id'] ?? '';
        $msgBody = $event['message']['text'] ?? '';

        // The webhook entry.id is the Facebook Page id. Match it against the page_id
        // we persist when the page was connected (InboxSetupController).
        $channelAccount = ChannelAccount::where('channel', 'messenger')
            ->whereJsonContains('meta_json->page_id', $pageId)
            ->first();

        // No matching page → the message belonged to a page that isn't connected to
        // any workspace. Drop it (and log) instead of silently writing it to
        // workspace 0, where it would never appear in any real inbox.
        if (! $channelAccount) {
            Log::warning('Messenger webhook: no channel account matched — message dropped', [
                'entry_id' => $pageId,
                'sender_id' => $senderId,
                'known_ids' => ChannelAccount::where('channel', 'messenger')
                    ->pluck('meta_json')
                    ->map(fn ($m) => $m['page_id'] ?? null)
                    ->filter()->values()->all(),
            ]);

            return null;
        }

        $workspaceId = $channelAccount->workspace_id;

        Log::info('Messenger webhook: inbound message matched', [
            'entry_id' => $pageId,
            'channel_account_id' => $channelAccount->id,
            'workspace_id' => $workspaceId,
            'sender_id' => $senderId,
            'mid' => $event['message']['mid'] ?? null,
        ]);

        [$type, $msgBody, $payload] = $this->extractMediaFromEvent($event);

        $contact = $this->resolveMessengerContact($workspaceId, $senderId, $channelAccount);

        $conversation = Conversation::firstOrCreate(
            ['workspace_id' => $workspaceId, 'contact_id' => $contact->id, 'channel_account_id' => $channelAccount->id],
            ['status' => 'open', 'external_thread_id' => $senderId]
        );

        $message = Message::create([
            'conversation_id' => $conversation->id,
            'direction' => 'in',
            'channel' => 'messenger',
            'type' => $type,
            'payload' => $payload,
            'body' => $msgBody,
            'status' => 'delivered',
            'provider_message_id' => $event['message']['mid'] ?? null,
            'sent_by' => 'human',
            'sent_at' => now(),
        ]);

        $conversation->update(['last_message_at' => now(), 'status' => 'open', 'unread_count' => $conversation->unread_count + 1]);

        MessageReceived::dispatch($message);

        Log::info('Messenger webhook: message stored', [
            'message_id' => $message->id,
            'conversation_id' => $conversation->id,
            'workspace_id' => $workspaceId,
        ]);

        return $message;
    }

    /**
     * Handle an echo event — a message the business sent from Meta Business Suite /
     * Facebook Page Inbox / automated responses. Recorded as an OUTBOUND message on the
     * same thread so the conversation stays complete and synchronized.
     */
    private function processEchoMessage(string $pageId, array $event): ?Message
    {
        $recipientId = $event['recipient']['id'] ?? '';
        $msgBody = $event['message']['text'] ?? '';
        $mid = $event['message']['mid'] ?? null;

        if ($recipientId === '') {
            Log::info('Messenger webhook: echo without recipient — skipped', ['entry_id' => $pageId]);

            return null;
        }

        $channelAccount = ChannelAccount::where('channel', 'messenger')
            ->whereJsonContains('meta_json->page_id', $pageId)
            ->first();

        if (! $channelAccount) {
            Log::warning('Messenger webhook: echo — no channel account matched, dropped', [
                'entry_id' => $pageId,
                'recipient_id' => $recipientId,
            ]);

            return null;
        }

        // A message already recorded with this mid (e.g. sent through the platform,
        // which then echoes back) must not be duplicated.
        if ($mid && Message::where('provider_message_id', $mid)->exists()) {
            Log::info('Messenger webhook: echo already recorded — skipped', ['mid' => $mid]);

            return null;
        }

        [$type, $msgBody, $payload] = $this->extractMediaFromEvent($event);

        $workspaceId = $channelAccount->workspace_id;

        Log::info('Messenger webhook: echo (outbound) matched', [
            'entry_id' => $pageId,
            'channel_account_id' => $channelAccount->id,
            'workspace_id' => $workspaceId,
            'recipient_id' => $recipientId,
            'mid' => $mid,
        ]);

        $contact = $this->resolveMessengerContact($workspaceId, $recipientId, $channelAccount);

        $conversation = Conversation::firstOrCreate(
            ['workspace_id' => $workspaceId, 'contact_id' => $contact->id, 'channel_account_id' => $channelAccount->id],
            ['status' => 'open', 'external_thread_id' => $recipientId]
        );

        $message = Message::create([
            'conversation_id' => $conversation->id,
            'direction' => 'out',
            'channel' => 'messenger',
            'type' => $type,
            'payload' => $payload,
            'body' => $msgBody,
            'status' => 'sent',
            'provider_message_id' => $mid,
            'sent_by' => 'human',
            'sent_at' => now(),
        ]);

        // Outbound: refresh the thread timestamp but do not bump unread_count.
        $conversation->update(['last_message_at' => now(), 'status' => 'open']);

        MessageReceived::dispatch($message);

        Log::info('Messenger webhook: echo message stored', [
            'message_id' => $message->id,
            'conversation_id' => $conversation->id,
            'workspace_id' => $workspaceId,
        ]);

        return $message;
    }

    /**
     * Parse and extract media attachment from a Messenger webhook event.
     * Returns [$type, $body, $payload].
     *
     * @return array{0: string, 1: string, 2: array}
     */
    private function extractMediaFromEvent(array $event, string $defaultBody = ''): array
    {
        $msgBody = $event['message']['text'] ?? $defaultBody;
        $attachments = $event['message']['attachments'] ?? [];
        $type = 'text';
        $payload = $event;

        if (! empty($attachments)) {
            $first = $attachments[0];
            $attType = $first['type'] ?? 'file';
            $remoteUrl = $first['payload']['url'] ?? null;

            if ($attType === 'audio') {
                $type = 'audio';
                $msgBody = $msgBody ?: 'Voice message';
            } elseif ($attType === 'image') {
                $type = 'image';
                $msgBody = $msgBody ?: '';
            } elseif ($attType === 'video') {
                $type = 'video';
                $msgBody = $msgBody ?: '';
            } else {
                $type = 'document';
                $msgBody = $msgBody ?: ($first['payload']['title'] ?? 'Document');
            }

            if ($remoteUrl) {
                $previewUrl = $remoteUrl;
                try {
                    $res = Http::timeout(6)->get($remoteUrl);
                    if ($res->successful()) {
                        $ext = match ($type) {
                            'audio' => 'aac',
                            'image' => 'jpg',
                            'video' => 'mp4',
                            default => 'bin',
                        };
                        $filename = 'message-media/' . uniqid('msgr_', true) . '.' . $ext;
                        Storage::disk('public')->put($filename, $res->body());
                        $previewUrl = Storage::disk('public')->url($filename);

                        // If audio voice recording, transcribe with Whisper SpeechToTextService
                        if ($type === 'audio') {
                            try {
                                $fullAudioPath = Storage::disk('public')->path($filename);
                                $sttService = app(\App\Modules\AI\Services\SpeechToTextService::class);
                                $transcription = $sttService->transcribe($fullAudioPath);
                                if (! empty($transcription)) {
                                    $msgBody = $transcription;
                                    $payload['transcription'] = $transcription;
                                    $payload['is_voice_record'] = true;
                                }
                            } catch (\Throwable $sttErr) {
                                Log::warning('MessengerDriver Whisper STT failed: ' . $sttErr->getMessage());
                            }
                        }
                    }
                } catch (\Throwable $e) {
                    Log::warning('Messenger media download failed, using remote url', ['error' => $e->getMessage()]);
                }

                $payload['preview_url'] = $previewUrl;
                $payload['link'] = $previewUrl;
            }
        }

        return [$type, $msgBody, $payload];
    }

    /**
     * Find-or-create the contact for a Messenger sender, keyed on the stable PSID
     * (stored in custom_fields.messenger_psid) so repeat messages map to ONE contact
     * instead of creating a new "Unknown" contact per message. Backfills the display
     * name and avatar from the page-scoped user profile when available.
     */
    private function resolveMessengerContact(int $workspaceId, string $psid, ChannelAccount $channelAccount): Contact
    {
        $profile = $this->fetchSenderProfile(
            $psid,
            $channelAccount->credentials['page_access_token'] ?? '',
            (string) ($channelAccount->meta_json['page_id'] ?? '')
        );

        $firstName = $profile['first_name'] ?? null;
        $lastName = $profile['last_name'] ?? null;

        $contact = Contact::where('workspace_id', $workspaceId)
            ->whereJsonContains('custom_fields->messenger_psid', $psid)
            ->first();

        if (! $contact) {
            $contact = Contact::create([
                'workspace_id' => $workspaceId,
                'source' => 'messenger',
                'first_name' => $firstName,
                'last_name' => $lastName,
                'custom_fields' => array_filter(['messenger_psid' => $psid]),
            ]);

            ContactCreated::dispatch($contact);
        } elseif ($firstName && ! $contact->first_name) {
            // Backfill name only when we learned one and the contact doesn't already
            // have one (never clobber a manually edited contact).
            $contact->update(['first_name' => $firstName, 'last_name' => $lastName]);
        }

        // The profile_pic URL from Graph is signed and expires, so download and
        // re-host it locally (per messenger.md) rather than storing the volatile URL.
        // Only fetched on first creation / when the contact has no stored avatar yet.
        if (! empty($profile['profile_pic']) && ! $contact->avatar) {
            $this->contactService->downloadAndStoreAvatar($contact, $profile['profile_pic']);
        }

        return $contact;
    }

    /**
     * Fetch a Messenger sender's profile (first/last name, profile picture).
     *
     * Tries two sources, in order:
     *   1. User Profile API  — GET /{PSID}?fields=first_name,last_name,profile_pic.
     *      Reads the *user's* profile; gated behind pages_messaging Advanced Access /
     *      Live mode, so for non-tester users on a dev/standard app it returns Graph
     *      error 100 ("missing permissions").
     *   2. Page Conversations API — GET /{page-id}/conversations?user_id={PSID}.
     *      Reads the *page's own* conversation, which the page owns, so it typically
     *      works under standard access where (1) fails. Yields the participant name
     *      (no picture). Used only as a fallback when (1) gives no name.
     *
     * On total failure we log and return an empty array so messaging still works.
     *
     * @return array<string, mixed>
     */
    private function fetchSenderProfile(string $psid, string $pageToken, string $pageId = ''): array
    {
        if ($psid === '' || $pageToken === '') {
            return [];
        }

        // --- 1. User Profile API ------------------------------------------------
        try {
            $resp = Http::withToken($pageToken)
                ->timeout(10)
                ->get(self::BASE."/{$psid}", [
                    'fields' => 'first_name,last_name,profile_pic',
                ]);

            if ($resp->successful()) {
                $data = $resp->json() ?? [];
                if (! empty($data['first_name']) || ! empty($data['last_name'])) {
                    Log::info('Messenger webhook: profile fetched (user profile api)', [
                        'psid' => $psid,
                        'first_name' => $data['first_name'] ?? null,
                        'last_name' => $data['last_name'] ?? null,
                        'has_picture' => ! empty($data['profile_pic']),
                    ]);

                    return $data;
                }

                Log::info('Messenger webhook: user profile api returned no name', [
                    'psid' => $psid,
                    'response' => $data,
                ]);
            } else {
                Log::info('Messenger webhook: user profile api failed', [
                    'psid' => $psid,
                    'status' => $resp->status(),
                    'error_code' => $resp->json('error.code'),
                    'error' => $resp->json('error.message'),
                ]);
            }
        } catch (\Throwable $e) {
            Log::info('Messenger webhook: user profile api exception', [
                'psid' => $psid,
                'error' => $e->getMessage(),
            ]);
        }

        // --- 2. Page Conversations API (fallback) -------------------------------
        if ($pageId !== '') {
            try {
                $conv = Http::withToken($pageToken)
                    ->timeout(10)
                    ->get(self::BASE."/{$pageId}/conversations", [
                        'platform' => 'messenger',
                        'user_id' => $psid,
                        'fields' => 'participants',
                    ]);

                if ($conv->successful()) {
                    $participants = $conv->json('data.0.participants.data') ?? [];
                    foreach ($participants as $p) {
                        // The participant whose id equals the PSID is the customer;
                        // the other is the page itself.
                        if (($p['id'] ?? '') === $psid && ! empty($p['name'])) {
                            $parts = preg_split('/\s+/u', trim((string) $p['name']), 2) ?: [];

                            Log::info('Messenger webhook: name from conversations api', [
                                'psid' => $psid,
                                'name' => $p['name'],
                            ]);

                            return [
                                'first_name' => $parts[0] ?? null,
                                'last_name' => $parts[1] ?? null,
                            ];
                        }
                    }

                    Log::info('Messenger webhook: conversations api returned no matching participant', [
                        'psid' => $psid,
                        'response' => $conv->json(),
                    ]);
                } else {
                    Log::info('Messenger webhook: conversations api failed', [
                        'psid' => $psid,
                        'status' => $conv->status(),
                        'error_code' => $conv->json('error.code'),
                        'error' => $conv->json('error.message'),
                    ]);
                }
            } catch (\Throwable $e) {
                Log::info('Messenger webhook: conversations api exception', [
                    'psid' => $psid,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return [];
    }
}
