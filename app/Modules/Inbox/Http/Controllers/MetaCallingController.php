<?php

namespace App\Modules\Inbox\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Inbox\Services\MetaCallingService;
use App\Modules\Shared\Models\CallLog;
use App\Modules\Shared\Models\Contact;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MetaCallingController extends Controller
{
    public function __construct(
        protected MetaCallingService $callingService
    ) {}

    /**
     * Accept incoming Messenger call with client SDP offer
     */
    public function accept(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'call_id' => 'required|string',
            'page_id' => 'required|string',
            'sdp' => 'required|string',
        ]);

        $result = $this->callingService->acceptCall(
            $validated['call_id'],
            $validated['page_id'],
            $validated['sdp']
        );

        if (! ($result['ok'] ?? false)) {
            return response()->json($result, 400);
        }

        return response()->json($result);
    }

    /**
     * Reject incoming Messenger call
     */
    public function reject(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'call_id' => 'required|string',
            'page_id' => 'required|string',
        ]);

        $result = $this->callingService->rejectCall(
            $validated['call_id'],
            $validated['page_id']
        );

        return response()->json($result);
    }

    /**
     * Terminate / hang up active Messenger call
     */
    public function terminate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'call_id' => 'required|string',
            'page_id' => 'required|string',
        ]);

        $result = $this->callingService->terminateCall(
            $validated['call_id'],
            $validated['page_id']
        );

        return response()->json($result);
    }

    /**
     * Initiate outbound Messenger call to a PSID
     */
    public function initiate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'page_id' => 'required|string',
            'psid' => 'required|string',
            'sdp' => 'required|string',
        ]);

        $workspaceId = $request->user()?->workspace_id ?? 1;

        $result = $this->callingService->initiateCall(
            $validated['page_id'],
            $validated['psid'],
            $validated['sdp'],
            $workspaceId
        );

        if (! ($result['ok'] ?? false)) {
            return response()->json($result, 400);
        }

        return response()->json($result);
    }

    /**
     * Check for active incoming calls
     */
    public function active(Request $request): JsonResponse
    {
        $workspaceId = $request->user()?->workspace_id ?? 1;
        $calls = $this->callingService->getActiveCalls($workspaceId);

        return response()->json([
            'ok' => true,
            'calls' => $calls,
        ]);
    }

    /**
     * Server-Sent Events stream for instant incoming call alerts
     */
    public function events(Request $request): StreamedResponse
    {
        $workspaceId = $request->user()?->workspace_id ?? 1;

        return response()->stream(function () use ($workspaceId) {
            $startTime = time();
            while (time() - $startTime < 25) { // 25s keepalive window
                $calls = $this->callingService->getActiveCalls($workspaceId);
                echo "data: " . json_encode(['calls' => $calls, 'ts' => time()]) . "\n\n";
                if (ob_get_level() > 0) {
                    ob_flush();
                }
                flush();
                sleep(2);
            }
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    /**
     * Get recent call history
     */
    public function history(Request $request): JsonResponse
    {
        $workspaceId = $request->user()?->workspace_id ?? 1;
        $channel = $request->query('channel');
        $limit = min((int) ($request->query('limit', 50)), 100);

        $history = $this->callingService->getCallHistory($workspaceId, $channel, $limit);

        return response()->json([
            'ok' => true,
            'calls' => $history,
        ]);
    }

    /**
     * Log a completed/missed call from frontend dialer (SIP / Messenger / WhatsApp)
     */
    public function logCall(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'channel' => 'required|string|in:messenger,whatsapp,sip',
            'direction' => 'required|string|in:inbound,outbound',
            'number' => 'nullable|string',
            'caller_number' => 'nullable|string',
            'recipient_number' => 'nullable|string',
            'caller_name' => 'nullable|string',
            'status' => 'required|string',
            'duration' => 'nullable|integer',
            'call_id' => 'nullable|string',
            'conversation_id' => 'nullable|integer',
            'contact_id' => 'nullable|integer',
            'meta' => 'nullable|array',
        ]);

        $workspaceId = $request->user()?->workspace_id ?? 1;
        $userId = $request->user()?->id;

        $callerNumber = $validated['caller_number'] ?? ($validated['direction'] === 'inbound' ? ($validated['number'] ?? null) : null);
        $recipientNumber = $validated['recipient_number'] ?? ($validated['direction'] === 'outbound' ? ($validated['number'] ?? null) : null);
        $callId = $validated['call_id'] ?? ('log_' . uniqid());

        $contactId = $validated['contact_id'] ?? null;
        $callerName = $validated['caller_name'] ?? null;

        // Auto-match contact by phone number or PSID if contact_id not provided
        if (! $contactId) {
            $searchNum = $validated['direction'] === 'inbound' ? $callerNumber : $recipientNumber;
            if ($searchNum) {
                $digits = preg_replace('/[^\d]/', '', (string) $searchNum);
                if (strlen($digits) >= 8) {
                    $suffix = substr($digits, -9);
                    $matchedContact = Contact::where('workspace_id', $workspaceId)
                        ->where(function ($q) use ($digits, $suffix) {
                            $q->where('phone_e164', 'like', "%{$suffix}")
                              ->orWhere('custom_fields->messenger_psid', (string) $digits);
                        })
                        ->first();

                    if ($matchedContact) {
                        $contactId = $matchedContact->id;
                        if (! $callerName || in_array($callerName, ['Incoming SIP Caller', 'Incoming Call', 'SIP Outbound', 'WhatsApp Outbound'])) {
                            $callerName = $matchedContact->full_name ?: $callerName;
                        }
                    }
                }
            }
        }

        $log = CallLog::updateOrCreate(
            ['call_id' => $callId],
            [
                'workspace_id' => $workspaceId,
                'user_id' => $userId,
                'channel' => $validated['channel'],
                'direction' => $validated['direction'],
                'caller_number' => $callerNumber,
                'caller_name' => $callerName,
                'recipient_number' => $recipientNumber,
                'status' => $validated['status'],
                'duration' => $validated['duration'] ?? 0,
                'conversation_id' => $validated['conversation_id'] ?? null,
                'contact_id' => $contactId,
                'meta_json' => $validated['meta'] ?? null,
                'started_at' => now()->subSeconds($validated['duration'] ?? 0),
                'ended_at' => now(),
            ]
        );

        return response()->json([
            'ok' => true,
            'log' => $log,
        ]);
    }
}
