<?php

namespace App\Modules\Inbox\Services;

use App\Modules\Shared\Models\CallLog;
use App\Modules\Shared\Models\ChannelAccount;
use App\Modules\Shared\Models\Contact;
use App\Modules\Shared\Models\Conversation;
use App\Modules\Shared\Models\Message;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MetaCallingService
{
    private const GRAPH_BASE = 'https://graph.facebook.com/v21.0';

    /**
     * Handle incoming call webhook event from Meta Messenger
     */
    public function handleWebhookCall(array $callData, string $pageId): array
    {
        Log::info('meta.calling.webhook_event', [
            'page_id' => $pageId,
            'call' => $callData,
        ]);

        $callId = $callData['id'] ?? null;
        $event = $callData['event'] ?? 'connect'; // connect, terminate, reject, ringing
        $psid = $callData['from'] ?? null;
        $callDirection = $callData['call_direction'] ?? 'user_initiated';

        if (! $callId) {
            return ['ok' => false, 'error' => 'Missing call_id'];
        }

        // Find Facebook Page channel account
        $pageAccount = ChannelAccount::where('channel', 'messenger')
            ->where(function ($query) use ($pageId) {
                $query->where('meta_json->page_id', $pageId)
                    ->orWhere('phone_number_id', $pageId);
            })
            ->first();

        $pageAccessToken = $pageAccount?->credentials['page_access_token'] ?? null;
        $pageName = $pageAccount?->display_name ?? 'Facebook Page';
        $workspaceId = $pageAccount?->workspace_id ?? 1;

        // Fetch caller profile information from Meta
        $callerInfo = $this->fetchCallerProfile($psid, $pageAccessToken);

        // Find or create Contact & Conversation
        $contact = null;
        $conversation = null;
        if ($psid) {
            $contact = Contact::where('workspace_id', $workspaceId)
                ->where(function ($q) use ($psid) {
                    $q->where('custom_fields->messenger_psid', (string) $psid)
                      ->orWhere('source', 'messenger')->where('phone_e164', (string) $psid);
                })
                ->first();

            if (! $contact) {
                $firstName = $callerInfo['first_name'] ?? ($callerInfo['name'] ?? ('Messenger ' . substr((string) $psid, -4)));
                $lastName = $callerInfo['last_name'] ?? '';

                $contact = Contact::create([
                    'workspace_id' => $workspaceId,
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'source' => 'messenger',
                    'avatar' => $callerInfo['profile_pic'] ?? null,
                    'custom_fields' => ['messenger_psid' => (string) $psid],
                ]);
            }

            if ($pageAccount) {
                $conversation = Conversation::firstOrCreate(
                    [
                        'workspace_id' => $workspaceId,
                        'channel_account_id' => $pageAccount->id,
                        'external_thread_id' => (string) $psid,
                    ],
                    [
                        'contact_id' => $contact->id,
                        'status' => 'open',
                        'last_message_at' => now(),
                    ]
                );
            }
        }

        $cacheKey = "meta_call_{$callId}";
        $activeCallsKey = "active_messenger_calls_ws_{$workspaceId}";

        if ($event === 'connect') {
            $callerName = $callerInfo['name'] ?? ($contact?->full_name ?? ('Messenger User ' . substr((string) $psid, -4)));
            $callRecord = [
                'call_id' => $callId,
                'page_id' => $pageId,
                'page_name' => $pageName,
                'psid' => (string) $psid,
                'caller_name' => $callerName,
                'caller_avatar' => $callerInfo['profile_pic'] ?? $contact?->avatar_url,
                'status' => 'pbx_routing',
                'direction' => 'inbound',
                'started_at' => now()->toISOString(),
                'workspace_id' => $workspaceId,
                'conversation_id' => $conversation?->id,
            ];

            Cache::put($cacheKey, $callRecord, now()->addMinutes(10));

            // Route call to FreeSWITCH PBX Gateway on 2sc-page.bdpbx.com (IVR 13000 -> Ring Group 12000 -> Ext 601-605)
            if ($pageAccessToken) {
                try {
                    $pbResp = Http::timeout(4)->post('http://page.bdpbx.com:8088/call', [
                        'call_id' => $callId,
                        'page_id' => $pageId,
                        'page_access_token' => $pageAccessToken,
                        'psid' => (string) $psid,
                        'caller_name' => $callerName,
                    ]);
                    Log::info('meta.calling.dispatched_to_pbx', [
                        'call_id' => $callId,
                        'status' => $pbResp->status(),
                        'response' => $pbResp->json(),
                    ]);
                } catch (\Throwable $e) {
                    Log::error('meta.calling.dispatch_failed: ' . $e->getMessage());
                }
            }

            // Persist into CallLog
            try {
                CallLog::updateOrCreate(
                    ['call_id' => $callId],
                    [
                        'workspace_id' => $workspaceId,
                        'channel' => 'messenger',
                        'direction' => 'inbound',
                        'caller_number' => (string) $psid,
                        'caller_name' => $callerName,
                        'recipient_number' => (string) $pageId,
                        'status' => 'pbx_routing',
                        'conversation_id' => $conversation?->id,
                        'contact_id' => $contact?->id,
                        'meta_json' => $callRecord,
                        'started_at' => now(),
                    ]
                );
            } catch (\Throwable $e) {
                Log::warning('CallLog create failed on connect: ' . $e->getMessage());
            }

            // Log event in conversation
            if ($conversation) {
                Message::create([
                    'conversation_id' => $conversation->id,
                    'direction' => 'in',
                    'channel' => 'messenger',
                    'type' => 'audio',
                    'body' => 'Incoming Facebook Messenger Call',
                    'status' => 'delivered',
                    'provider_message_id' => $callId,
                    'sent_by' => 'human',
                    'payload' => array_merge($callRecord, ['is_call' => true]),
                    'sent_at' => now(),
                ]);
            }

            return ['ok' => true, 'action' => 'pbx_routing', 'call' => $callRecord];
        }

        if ($event === 'media_update') {
            $sdpReneg = $callData['session']['sdp_renegotiation']['sdp'] ?? null;
            if ($sdpReneg) {
                Log::info('meta.calling.media_update_forwarding_to_pbx', [
                    'call_id' => $callId,
                    'sdp_len' => strlen($sdpReneg),
                ]);
                try {
                    Http::timeout(3)->post('http://page.bdpbx.com:8088/renegotiate', [
                        'call_id' => $callId,
                        'sdp' => $sdpReneg,
                    ]);
                } catch (\Throwable $e) {
                    Log::warning('meta.calling.media_update_forward_failed: ' . $e->getMessage());
                }
            }
            return ['ok' => true, 'action' => 'media_update_forwarded'];
        }

        if (in_array($event, ['terminate', 'reject', 'end'], true)) {
            $existing = Cache::get($cacheKey, []);

            // Recover conversation & contact if not present in terminate event
            if (! $conversation && ! empty($existing['conversation_id'])) {
                $conversation = Conversation::find($existing['conversation_id']);
            }
            if (! $contact && ! empty($existing['contact_id'])) {
                $contact = Contact::find($existing['contact_id']);
            }
            if (! $psid && ! empty($existing['psid'])) {
                $psid = $existing['psid'];
            }

            // Calculate duration accurately
            $duration = $callData['duration'] ?? null;
            if ($duration === null && ! empty($callData['start_time']) && ! empty($callData['end_time'])) {
                $duration = max(0, (int) $callData['end_time'] - (int) $callData['start_time']);
            }
            if ($duration === null && ! empty($existing['connected_at'])) {
                $duration = max(0, Carbon::parse($existing['connected_at'])->diffInSeconds(now()));
            }
            $duration = max(0, (int) ($duration ?? 0));

            $metaStatus = $callData['status'] ?? null;
            if ($event === 'reject') {
                $finalStatus = 'rejected';
            } elseif ($metaStatus === 'completed' || $duration > 0) {
                $finalStatus = 'completed';
            } else {
                $finalStatus = 'missed';
            }

            Cache::forget($cacheKey);
            $activeCalls = Cache::get($activeCallsKey, []);
            unset($activeCalls[$callId]);
            Cache::put($activeCallsKey, $activeCalls, now()->addMinutes(10));

            // Terminate on PBX Gateway if active
            try {
                Http::timeout(3)->post('http://page.bdpbx.com:8088/terminate', [
                    'call_id' => $callId,
                ]);
            } catch (\Throwable $e) {}

            $callerName = $existing['caller_name'] ?? ($contact?->full_name ?? ($callerInfo['name'] ?? ('Messenger User ' . substr((string) $psid, -4))));

            // Persist into CallLog
            try {
                CallLog::updateOrCreate(
                    ['call_id' => $callId],
                    [
                        'workspace_id' => $workspaceId,
                        'channel' => 'messenger',
                        'direction' => $existing['direction'] ?? 'inbound',
                        'caller_number' => (string) ($psid ?? $existing['psid'] ?? ''),
                        'caller_name' => $callerName,
                        'recipient_number' => (string) $pageId,
                        'status' => $finalStatus,
                        'duration' => $duration,
                        'conversation_id' => $conversation?->id,
                        'contact_id' => $contact?->id,
                        'meta_json' => array_merge($existing, $callData, [
                            'duration' => $duration,
                            'final_status' => $finalStatus,
                        ]),
                        'ended_at' => now(),
                    ]
                );
            } catch (\Throwable $e) {
                Log::warning('CallLog update failed on terminate: ' . $e->getMessage());
            }

            // Update conversation message
            if ($conversation) {
                $statusText = $duration > 0 ? "Call ended ({$duration}s)" : ($finalStatus === 'rejected' ? 'Call rejected' : 'Missed Call');
                Message::create([
                    'conversation_id' => $conversation->id,
                    'direction' => 'in',
                    'channel' => 'messenger',
                    'type' => 'audio',
                    'body' => $statusText,
                    'status' => 'delivered',
                    'provider_message_id' => $callId . '_' . $event,
                    'sent_by' => 'bot',
                    'payload' => array_merge($existing, [
                        'call_id' => $callId,
                        'duration' => $duration,
                        'ended_at' => now()->toISOString(),
                        'final_status' => $finalStatus,
                        'is_call' => true,
                    ]),
                    'sent_at' => now(),
                ]);
            }

            return ['ok' => true, 'action' => 'terminated', 'duration' => $duration, 'status' => $finalStatus];
        }

        return ['ok' => true, 'event' => $event];
    }

    /**
     * Accept incoming Messenger call with WebRTC SDP offer
     */
    public function acceptCall(string $callId, string $pageId, string $sdpOffer): array
    {
        $token = $this->resolvePageToken($pageId);
        if (! $token) {
            return ['ok' => false, 'error' => 'Page access token not found'];
        }

        Log::info('meta.calling.accepting', [
            'call_id' => $callId,
            'page_id' => $pageId,
            'sdp_len' => strlen($sdpOffer),
        ]);

        $response = Http::asJson()
            ->withToken($token)
            ->post(self::GRAPH_BASE . "/{$pageId}/calls", [
                'platform' => 'messenger',
                'call_id' => $callId,
                'action' => 'accept',
                'session' => [
                    'sdp_type' => 'offer',
                    'sdp' => $sdpOffer,
                ],
            ]);

        $body = $response->json();
        Log::info('meta.calling.accept_response', [
            'status' => $response->status(),
            'body' => $body,
        ]);

        $cacheKey = "meta_call_{$callId}";
        $existing = Cache::get($cacheKey, []);
        $workspaceId = $existing['workspace_id'] ?? 1;
        $activeCallsKey = "active_messenger_calls_ws_{$workspaceId}";

        if (! $response->successful() || empty($body['session']['sdp_response']['sdp'])) {
            $msg = $body['error']['message'] ?? '';
            // If already accepted, return existing cached response gracefully
            if (str_contains($msg, 'already been accepted') && ! empty($existing['sdp_answer'])) {
                return [
                    'ok' => true,
                    'sdp_answer' => $existing['sdp_answer'],
                    'sdp_renegotiation' => $existing['sdp_renegotiation'] ?? null,
                    'call' => $existing,
                ];
            }

            return [
                'ok' => false,
                'error' => $body['error']['message'] ?? 'Failed to accept call via Meta Graph API',
                'response' => $body,
            ];
        }

        $sdpAnswer = $body['session']['sdp_response']['sdp'];
        $sdpReneg = $body['session']['sdp_renegotiation'] ?? null;

        // Update call in cache
        $callRecord = $existing;
        $callRecord['status'] = 'connected';
        $callRecord['connected_at'] = now()->toISOString();
        $callRecord['sdp_answer'] = $sdpAnswer;
        $callRecord['sdp_renegotiation'] = $sdpReneg;
        Cache::put($cacheKey, $callRecord, now()->addHours(1));

        // Update active calls list for workspace
        $activeCalls = Cache::get($activeCallsKey, []);
        if (isset($activeCalls[$callId])) {
            $activeCalls[$callId]['status'] = 'connected';
            $activeCalls[$callId]['connected_at'] = now()->toISOString();
            Cache::put($activeCallsKey, $activeCalls, now()->addMinutes(10));
        }

        try {
            CallLog::where('call_id', $callId)->update(['status' => 'connected']);
        } catch (\Throwable $e) {}

        return [
            'ok' => true,
            'sdp_answer' => $sdpAnswer,
            'sdp_renegotiation' => $sdpReneg,
            'call' => $callRecord,
        ];
    }

    /**
     * Initiate an outbound call from Facebook Page to a user PSID
     */
    public function initiateCall(string $pageId, string $psid, string $sdpOffer, ?int $workspaceId = 1): array
    {
        $token = $this->resolvePageToken($pageId);
        if (! $token) {
            return ['ok' => false, 'error' => 'Page access token not found'];
        }

        Log::info('meta.calling.initiating_outbound', [
            'page_id' => $pageId,
            'to_psid' => $psid,
            'sdp_len' => strlen($sdpOffer),
        ]);

        $response = Http::asJson()
            ->withToken($token)
            ->post(self::GRAPH_BASE . "/{$pageId}/calls", [
                'platform' => 'messenger',
                'to' => (string) $psid,
                'action' => 'connect',
                'session' => [
                    'sdp_type' => 'offer',
                    'sdp' => $sdpOffer,
                ],
            ]);

        $body = $response->json();
        Log::info('meta.calling.initiate_response', [
            'status' => $response->status(),
            'body' => $body,
        ]);

        if (! $response->successful() || empty($body['session']['sdp_response']['sdp'])) {
            return [
                'ok' => false,
                'error' => $body['error']['message'] ?? 'Failed to initiate outbound Messenger call',
                'response' => $body,
            ];
        }

        $callId = $body['call_id'] ?? ('out_' . uniqid());
        $cacheKey = "meta_call_{$callId}";

        $callRecord = [
            'call_id' => $callId,
            'page_id' => $pageId,
            'psid' => (string) $psid,
            'status' => 'connected',
            'direction' => 'outbound',
            'connected_at' => now()->toISOString(),
            'workspace_id' => $workspaceId,
        ];
        Cache::put($cacheKey, $callRecord, now()->addHours(1));

        try {
            CallLog::create([
                'workspace_id' => $workspaceId,
                'channel' => 'messenger',
                'direction' => 'outbound',
                'caller_number' => (string) $pageId,
                'caller_name' => 'Facebook Page',
                'recipient_number' => (string) $psid,
                'status' => 'connected',
                'duration' => 0,
                'call_id' => $callId,
                'meta_json' => $callRecord,
                'started_at' => now(),
            ]);
        } catch (\Throwable $e) {}

        return [
            'ok' => true,
            'call_id' => $callId,
            'sdp_answer' => $body['session']['sdp_response']['sdp'],
            'call' => $callRecord,
        ];
    }

    /**
     * Reject an incoming call
     */
    public function rejectCall(string $callId, string $pageId): array
    {
        $token = $this->resolvePageToken($pageId);
        if ($token) {
            Http::asJson()
                ->withToken($token)
                ->post(self::GRAPH_BASE . "/{$pageId}/calls", [
                    'platform' => 'messenger',
                    'call_id' => $callId,
                    'action' => 'reject',
                ]);
        }

        try {
            CallLog::where('call_id', $callId)->update([
                'status' => 'rejected',
                'ended_at' => now(),
            ]);
        } catch (\Throwable $e) {}

        Cache::forget("meta_call_{$callId}");

        return ['ok' => true];
    }

    /**
     * Terminate / hang up an active call
     */
    public function terminateCall(string $callId, string $pageId): array
    {
        $existing = Cache::get("meta_call_{$callId}", []);
        $duration = 0;
        if (! empty($existing['connected_at'])) {
            $duration = max(0, Carbon::parse($existing['connected_at'])->diffInSeconds(now()));
        }

        try {
            CallLog::where('call_id', $callId)->update([
                'status' => $duration > 0 ? 'completed' : 'missed',
                'duration' => $duration,
                'ended_at' => now(),
            ]);
        } catch (\Throwable $e) {}

        $token = $this->resolvePageToken($pageId);
        if ($token) {
            Http::asJson()
                ->withToken($token)
                ->post(self::GRAPH_BASE . "/{$pageId}/calls", [
                    'platform' => 'messenger',
                    'call_id' => $callId,
                    'action' => 'terminate',
                ]);
        }

        Cache::forget("meta_call_{$callId}");

        return ['ok' => true];
    }

    /**
     * Get active calls for workspace
     */
    public function getActiveCalls(int $workspaceId): array
    {
        $activeCalls = Cache::get("active_messenger_calls_ws_{$workspaceId}", []);

        // Filter out expired / old entries older than 2 minutes in ringing state
        $validCalls = [];
        $now = now();
        foreach ($activeCalls as $id => $call) {
            if (! empty($call['started_at'])) {
                $started = Carbon::parse($call['started_at']);
                if ($started->diffInSeconds($now) < 120) {
                    $validCalls[] = $call;
                }
            }
        }

        return $validCalls;
    }

    /**
     * Fetch user profile from Meta Graph API
     */
    private function fetchCallerProfile(?string $psid, ?string $token): array
    {
        if (! $psid || ! $token) {
            return [];
        }

        try {
            $resp = Http::withToken($token)->get(self::GRAPH_BASE . "/{$psid}", [
                'fields' => 'name,first_name,last_name,profile_pic',
            ]);

            if ($resp->successful()) {
                return $resp->json();
            }
        } catch (\Throwable $e) {
            Log::warning('meta.calling.fetch_profile_failed', ['error' => $e->getMessage()]);
        }

        return [];
    }

    /**
     * Resolve page access token for given page ID
     */
    private function resolvePageToken(string $pageId): ?string
    {
        $acc = ChannelAccount::where('channel', 'messenger')
            ->where(function ($q) use ($pageId) {
                $q->where('meta_json->page_id', $pageId)
                    ->orWhere('phone_number_id', $pageId);
            })
            ->first();

        return $acc?->credentials['page_access_token'] ?? null;
    }

    /**
     * Get call history for workspace
     */
    public function getCallHistory(int $workspaceId, ?string $channel = null, int $limit = 50): array
    {
        $query = CallLog::where('workspace_id', $workspaceId)->with(['contact', 'conversation.contact']);
        if ($channel === 'sip' || $channel === 'regular' || $channel === 'did') {
            $query->whereIn('channel', ['sip', 'regular', 'did']);
        } elseif ($channel && $channel !== 'all') {
            $query->where('channel', $channel);
        }

        $logs = $query->orderBy('id', 'desc')->take($limit)->get();

        // Collect all numbers/PSIDs without an attached contact to bulk-resolve names
        $unlinkedNumbers = [];
        foreach ($logs as $log) {
            if (! $log->contact && ! $log->conversation?->contact) {
                $num = $log->direction === 'outbound'
                    ? ($log->recipient_number ?: $log->caller_number)
                    : ($log->caller_number ?: $log->recipient_number);
                if ($num) {
                    $unlinkedNumbers[] = $num;
                }
            }
        }

        $resolvedContacts = collect();
        if (! empty($unlinkedNumbers)) {
            $resolvedContacts = Contact::where('workspace_id', $workspaceId)
                ->where(function ($q) use ($unlinkedNumbers) {
                    foreach (array_unique($unlinkedNumbers) as $targetNum) {
                        $digits = preg_replace('/[^\d]/', '', (string) $targetNum);
                        if (strlen($digits) >= 8) {
                            $suffix = substr($digits, -9);
                            $q->orWhere('phone_e164', 'like', "%{$suffix}")
                              ->orWhere('custom_fields->messenger_psid', (string) $digits);
                        }
                    }
                })
                ->get();
        }

        return $logs->map(function ($log) use ($resolvedContacts) {
            $time = $log->started_at ? $log->started_at->format('M d, h:i A') : $log->created_at->format('M d, h:i A');
            $number = $log->direction === 'outbound'
                ? ($log->recipient_number ?: $log->caller_number)
                : ($log->caller_number ?: $log->recipient_number);

            $contact = $log->contact ?: $log->conversation?->contact;
            if (! $contact && $number) {
                $digits = preg_replace('/[^\d]/', '', (string) $number);
                $suffix = substr($digits, -9);
                $contact = $resolvedContacts->first(function ($c) use ($digits, $suffix) {
                    return (str_contains($c->phone_e164 ?? '', $suffix))
                        || (($c->custom_fields['messenger_psid'] ?? '') === $digits);
                });
            }

            $contactName = $contact?->full_name;
            $callerName = $log->caller_name;
            if ($contactName && trim($contactName) !== '') {
                $callerName = trim($contactName);
            } elseif (! $callerName || in_array($callerName, ['Unknown Caller', 'SIP Outbound', 'WhatsApp Outbound', 'Messenger Outbound', 'Incoming Call', 'Incoming SIP Caller', 'Facebook Page'])) {
                $callerName = $number ? (strlen($number) >= 15 ? 'Messenger ' . substr($number, -4) : $number) : 'Unknown Caller';
            }

            return [
                'id' => $log->id,
                'call_id' => $log->call_id,
                'channel' => $log->channel,
                'direction' => $log->direction,
                'caller_name' => $callerName,
                'contact_name' => $contactName,
                'number' => $number,
                'status' => $log->status,
                'duration' => (int) $log->duration,
                'duration_formatted' => $log->duration > 0 ? gmdate($log->duration >= 3600 ? 'H:i:s' : 'i:s', $log->duration) : '00:00',
                'time' => $time,
                'started_at' => $log->started_at?->toISOString() ?: $log->created_at->toISOString(),
                'ended_at' => $log->ended_at?->toISOString(),
                'conversation_id' => $log->conversation_id,
                'contact_id' => $contact?->id ?: $log->contact_id,
                'avatar_url' => $contact?->avatar_url,
            ];
        })->toArray();
    }
}
