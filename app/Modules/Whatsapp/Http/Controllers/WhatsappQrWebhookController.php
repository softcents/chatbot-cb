<?php

namespace App\Modules\Whatsapp\Http\Controllers;

use App\Events\MessageReceived;
use App\Http\Controllers\Controller;
use App\Modules\Shared\Models\ChannelAccount;
use App\Modules\Shared\Models\Contact;
use App\Modules\Shared\Models\Conversation;
use App\Modules\Shared\Models\Message;
use App\Modules\Shared\Services\ContactService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class WhatsappQrWebhookController extends Controller
{
    public function __construct(
        private readonly ContactService $contactService,
    ) {}

    public function handle(Request $request): JsonResponse
    {
        $payload = $request->all();
        $event = $payload['event'] ?? null;
        $sessionId = $payload['sessionId'] ?? 'ws_1';

        // Extract workspace_id from session string (e.g., "ws_1" or "ws_1_abc123" -> 1)
        $workspaceId = 1;
        if (preg_match('/^ws_(\d+)/', $sessionId, $matches)) {
            $workspaceId = (int) $matches[1];
        }

        switch ($event) {
            case 'qr':
                $qr = $payload['qr'] ?? null;
                if ($qr) {
                    Cache::put("whatsapp_qr:{$sessionId}", $qr, now()->addMinutes(2));
                    Cache::put("whatsapp_qr_status:{$sessionId}", 'scan_qr', now()->addMinutes(2));
                }
                return response()->json(['status' => 'qr_cached']);

            case 'connected':
                $phone = $payload['phoneNumber'] ?? '';
                $name = $payload['name'] ?? null;

                Cache::put("whatsapp_qr_status:{$sessionId}", 'connected', now()->addDays(7));
                Cache::forget("whatsapp_qr:{$sessionId}");

                $account = ChannelAccount::where('workspace_id', $workspaceId)
                    ->where('channel', 'whatsapp')
                    ->where('provider', 'baileys')
                    ->whereJsonContains('meta_json->session_id', $sessionId)
                    ->first();

                if (! $account) {
                    $account = ChannelAccount::where('workspace_id', $workspaceId)
                        ->where('channel', 'whatsapp')
                        ->where('provider', 'baileys')
                        ->whereNull('phone_number_id')
                        ->first();
                }

                if (! $account) {
                    $account = new ChannelAccount();
                    $account->workspace_id = $workspaceId;
                    $account->channel = 'whatsapp';
                    $account->provider = 'baileys';
                }

                $account->display_name = $name ?: ('WhatsApp (' . $phone . ')');
                $account->phone_number_id = $phone;
                $account->status = 'active';

                $meta = $account->meta_json ?? [];
                $meta['session_id'] = $sessionId;
                $meta['phone'] = $phone;
                $meta['name'] = $name;
                $meta['connected_at'] = now()->toISOString();
                // Assign AI chatbot ID 6 by default if not set
                if (empty($meta['ai_chatbot_id'])) {
                    $meta['ai_chatbot_id'] = 6;
                }
                $account->meta_json = $meta;
                $account->save();

                Log::info('WhatsApp QR connected and ChannelAccount activated', [
                    'channel_account_id' => $account->id,
                    'phone' => $phone,
                    'workspace_id' => $workspaceId,
                ]);

                return response()->json(['status' => 'connected_saved', 'account_id' => $account->id]);

            case 'disconnected':
                Cache::put("whatsapp_qr_status:{$sessionId}", 'disconnected', now()->addDays(1));
                Cache::forget("whatsapp_qr:{$sessionId}");

                $account = ChannelAccount::where('channel', 'whatsapp')
                    ->where('provider', 'baileys')
                    ->whereJsonContains('meta_json->session_id', $sessionId)
                    ->first();

                if ($account) {
                    $account->update(['status' => 'inactive']);
                }

                Log::info('WhatsApp QR disconnected', ['session_id' => $sessionId]);
                return response()->json(['status' => 'disconnected_saved']);

            case 'message':
                return $this->handleIncomingMessage($payload, $sessionId, $workspaceId);

            default:
                return response()->json(['status' => 'ignored']);
        }
    }

    private function handleIncomingMessage(array $payload, string $sessionId, int $workspaceId): JsonResponse
    {
        $messageId = $payload['messageId'] ?? null;
        $from = $payload['from'] ?? '';
        $name = $payload['name'] ?? '';
        $text = $payload['text'] ?? '';
        $type = $payload['type'] ?? 'text';
        $raw = $payload['raw'] ?? [];

        if (empty($from)) {
            return response()->json(['error' => 'Missing from number'], 400);
        }

        // Idempotency check: provider_message_id
        if ($messageId && Message::where('provider_message_id', $messageId)->exists()) {
            return response()->json(['status' => 'duplicate']);
        }

        // Locate active ChannelAccount for this exact session
        $account = ChannelAccount::where('channel', 'whatsapp')
            ->where('provider', 'baileys')
            ->whereJsonContains('meta_json->session_id', $sessionId)
            ->first();

        if (! $account) {
            $account = ChannelAccount::where('workspace_id', $workspaceId)
                ->where('channel', 'whatsapp')
                ->where('provider', 'baileys')
                ->first();
        }

        if (! $account) {
            // Fallback to any active Baileys account
            $account = ChannelAccount::where('channel', 'whatsapp')
                ->where('provider', 'baileys')
                ->first();
        }

        if (! $account) {
            Log::warning('WhatsApp QR inbound message dropped — no active Baileys channel_account', [
                'session_id' => $sessionId,
                'from' => $from,
            ]);
            return response()->json(['status' => 'no_channel_account']);
        }

        // Clean & format E164 phone
        $cleanPhone = preg_replace('/[^0-9]/', '', $from);
        $phoneE164 = '+' . $cleanPhone;

        // Upsert contact
        $contactData = [
            'phone_e164' => $phoneE164,
            'opt_in_whatsapp' => true,
            'source' => 'whatsapp_qr',
        ];
        if (! empty($name)) {
            $contactData['first_name'] = $name;
        }

        $contact = $this->contactService->upsert($account->workspace_id, $contactData);

        $remoteJid = $payload['remoteJid'] ?? ($raw['key']['remoteJid'] ?? null);

        // Find or create conversation
        $conversation = Conversation::firstOrCreate(
            [
                'workspace_id' => $account->workspace_id,
                'contact_id' => $contact->id,
                'channel_account_id' => $account->id,
            ],
            [
                'status' => 'open',
                'assigned_to' => 'bot',
                'external_thread_id' => $remoteJid,
                'last_message_at' => now(),
            ]
        );

        if ($remoteJid && $conversation->external_thread_id !== $remoteJid) {
            $conversation->update(['external_thread_id' => $remoteJid]);
        }

        // Create Message
        $msg = Message::create([
            'conversation_id' => $conversation->id,
            'direction' => 'in',
            'channel' => 'whatsapp',
            'type' => $type ?: 'text',
            'body' => $text,
            'payload' => $raw,
            'status' => 'delivered',
            'provider_message_id' => $messageId,
            'sent_at' => now(),
        ]);

        $conversation->update(['last_message_at' => now()]);

        // Dispatch MessageReceived event so AutoReplyListener & ChatbotRunner trigger automatically!
        MessageReceived::dispatch($msg);

        Log::info('WhatsApp QR message processed and dispatched', [
            'message_id' => $msg->id,
            'conversation_id' => $conversation->id,
            'from' => $from,
            'text' => $text,
        ]);

        return response()->json(['status' => 'processed', 'message_id' => $msg->id]);
    }
}
