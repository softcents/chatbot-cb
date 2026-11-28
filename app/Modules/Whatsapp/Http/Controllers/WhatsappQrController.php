<?php

namespace App\Modules\Whatsapp\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Shared\Models\ChannelAccount;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class WhatsappQrController extends Controller
{
    private string $serviceBaseUrl = 'http://127.0.0.1:3005';

    public function accounts(Request $request): JsonResponse
    {
        $workspaceId = $request->user()->current_workspace_id ?? $request->user()->workspace_id ?? 1;

        $accounts = ChannelAccount::where('workspace_id', $workspaceId)
            ->where('channel', 'whatsapp')
            ->where('provider', 'baileys')
            ->get()
            ->map(fn ($a) => [
                'id' => $a->id,
                'display_name' => $a->display_name,
                'phone_number_id' => $a->phone_number_id,
                'status' => $a->status,
                'session_id' => $a->meta_json['session_id'] ?? ('ws_' . $workspaceId . '_' . $a->id),
                'ai_chatbot_id' => $a->meta_json['ai_chatbot_id'] ?? null,
                'connected_at' => $a->meta_json['connected_at'] ?? null,
            ]);

        return response()->json(['accounts' => $accounts]);
    }

    public function status(Request $request): JsonResponse
    {
        $workspaceId = $request->user()->current_workspace_id ?? $request->user()->workspace_id ?? 1;
        $sessionId = $request->query('session_id');

        if (! $sessionId) {
            $accountId = $request->query('account_id');
            if ($accountId) {
                $account = ChannelAccount::where('workspace_id', $workspaceId)->find($accountId);
                $sessionId = $account?->meta_json['session_id'] ?? null;
            }
        }

        $sessionId ??= 'ws_' . $workspaceId;

        $account = ChannelAccount::where('workspace_id', $workspaceId)
            ->where('channel', 'whatsapp')
            ->where('provider', 'baileys')
            ->whereJsonContains('meta_json->session_id', $sessionId)
            ->first();

        try {
            $response = Http::timeout(5)->get("{$this->serviceBaseUrl}/session/{$sessionId}/status");
            if ($response->successful()) {
                $data = $response->json();
                return response()->json([
                    'success' => true,
                    'sessionId' => $sessionId,
                    'status' => $data['status'] ?? 'disconnected',
                    'qr' => $data['qr'] ?? null,
                    'phoneNumber' => $data['phoneNumber'] ?? ($account?->phone_number_id),
                    'name' => $data['name'] ?? ($account?->display_name),
                    'channelAccount' => $account ? [
                        'id' => $account->id,
                        'display_name' => $account->display_name,
                        'phone_number_id' => $account->phone_number_id,
                        'status' => $account->status,
                        'session_id' => $sessionId,
                        'ai_chatbot_id' => $account->meta_json['ai_chatbot_id'] ?? null,
                    ] : null,
                ]);
            }
        } catch (\Throwable $e) {
            Log::warning('WhatsApp QR service status check failed: ' . $e->getMessage());
        }

        return response()->json([
            'success' => false,
            'sessionId' => $sessionId,
            'status' => $account && $account->status === 'active' ? 'connected' : 'disconnected',
            'qr' => null,
            'phoneNumber' => $account?->phone_number_id,
            'name' => $account?->display_name,
            'channelAccount' => $account,
        ]);
    }

    public function start(Request $request): JsonResponse
    {
        $workspaceId = $request->user()->current_workspace_id ?? $request->user()->workspace_id ?? 1;
        $sessionId = $request->input('session_id');
        $accountId = $request->input('account_id');
        $isNew = $request->boolean('new', false);

        if ($accountId) {
            $account = ChannelAccount::where('workspace_id', $workspaceId)->find($accountId);
            if ($account && ! empty($account->meta_json['session_id'])) {
                $sessionId = $account->meta_json['session_id'];
            }
        }

        if (! $sessionId || $isNew) {
            $randomSuffix = bin2hex(random_bytes(3));
            $sessionId = 'ws_' . $workspaceId . '_' . $randomSuffix;

            // Create a pending ChannelAccount row
            $account = ChannelAccount::create([
                'workspace_id' => $workspaceId,
                'channel' => 'whatsapp',
                'provider' => 'baileys',
                'display_name' => 'WhatsApp Account (' . strtoupper($randomSuffix) . ')',
                'status' => 'inactive',
                'meta_json' => [
                    'session_id' => $sessionId,
                    'ai_chatbot_id' => 6,
                ],
            ]);
            $accountId = $account->id;
        }

        try {
            $response = Http::timeout(10)->post("{$this->serviceBaseUrl}/session/{$sessionId}/start");
            if ($response->successful()) {
                $data = $response->json();
                return response()->json(array_merge($data, [
                    'sessionId' => $sessionId,
                    'accountId' => $accountId,
                ]));
            }
            return response()->json([
                'success' => false,
                'error' => 'Failed to start session on Node service: ' . $response->body(),
            ], 500);
        } catch (\Throwable $e) {
            Log::error('WhatsApp QR start error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    public function logout(Request $request): JsonResponse
    {
        $workspaceId = $request->user()->current_workspace_id ?? $request->user()->workspace_id ?? 1;
        $sessionId = $request->input('session_id');
        $accountId = $request->input('account_id');

        if ($accountId && ! $sessionId) {
            $account = ChannelAccount::where('workspace_id', $workspaceId)->find($accountId);
            $sessionId = $account?->meta_json['session_id'] ?? null;
        }

        $sessionId ??= 'ws_' . $workspaceId;

        try {
            Http::timeout(10)->post("{$this->serviceBaseUrl}/session/{$sessionId}/logout");
        } catch (\Throwable $e) {
            Log::warning('WhatsApp QR logout call failed: ' . $e->getMessage());
        }

        $account = ChannelAccount::where('workspace_id', $workspaceId)
            ->where('channel', 'whatsapp')
            ->where('provider', 'baileys')
            ->whereJsonContains('meta_json->session_id', $sessionId)
            ->first();

        if ($account) {
            $account->update(['status' => 'inactive']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Logged out successfully',
        ]);
    }

    public function destroy(Request $request, ChannelAccount $channelAccount): JsonResponse
    {
        $workspaceId = $request->user()->current_workspace_id ?? $request->user()->workspace_id ?? 1;

        if ($channelAccount->workspace_id !== $workspaceId) {
            abort(403);
        }

        $sessionId = $channelAccount->meta_json['session_id'] ?? null;
        if ($sessionId) {
            try {
                Http::timeout(10)->post("{$this->serviceBaseUrl}/session/{$sessionId}/logout");
            } catch (\Throwable $e) {
                // ignore
            }
        }

        $channelAccount->delete();

        return response()->json([
            'success' => true,
            'message' => 'WhatsApp account deleted successfully',
        ]);
    }
}
