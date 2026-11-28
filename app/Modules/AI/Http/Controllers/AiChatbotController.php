<?php

namespace App\Modules\AI\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\AI\Models\AiChatbot;
use App\Modules\AI\Models\AiKnowledgeBase;
use App\Modules\AI\Services\ChatbotRunner;
use App\Modules\Shared\Models\Conversation;
use App\Modules\Shared\Models\Message;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AiChatbotController extends Controller
{
    private function workspaceId(Request $request): int
    {
        return (int) ($request->user()->current_workspace_id ?? $request->user()->workspace_id);
    }

    public function index(Request $request): Response
    {
        $wid = $this->workspaceId($request);
        $chatbots = AiChatbot::where('workspace_id', $wid)->with('knowledgeBase')->latest()->get();
        $knowledgeBases = AiKnowledgeBase::where('workspace_id', $wid)->get(['id', 'name']);
        $channelAccounts = \App\Modules\Shared\Models\ChannelAccount::where('workspace_id', $wid)
            ->where('status', 'active')
            ->get(['id', 'channel', 'provider', 'display_name', 'meta_json']);

        return Inertia::render('AI/Chatbots/Index', [
            'chatbots' => $chatbots,
            'knowledgeBases' => $knowledgeBases,
            'channelAccounts' => $channelAccounts,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:128'],
        ]);

        AiChatbot::create(array_merge($validated, ['workspace_id' => $wid]));

        return back()->with('success', 'Chatbot created.');
    }

    public function update(Request $request, AiChatbot $chatbot): RedirectResponse
    {
        $this->authorise($request, $chatbot);
        $wid = $this->workspaceId($request);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:128'],
            'ai_kb_id' => ['nullable'],
            'system_prompt' => ['nullable', 'string'],
            'tone' => ['nullable', 'string', 'max:64'],
            'max_context_chunks' => ['nullable', 'integer', 'min:1', 'max:20'],
            'fallback_reply' => ['nullable', 'string', 'max:10000'],
            'media_url' => ['nullable', 'string', 'max:2048'],
            'media_trigger' => ['nullable', 'string', 'max:32'],
            'channels' => ['nullable', 'array'],
            'enabled' => ['boolean'],
        ]);

        // Verify the knowledge base belongs to this workspace
        if (! empty($validated['ai_kb_id'])) {
            $kbExists = AiKnowledgeBase::where('workspace_id', $wid)
                ->where('id', (int) $validated['ai_kb_id'])
                ->exists();
            abort_unless($kbExists, 422);
            $validated['ai_kb_id'] = (int) $validated['ai_kb_id'];
        } else {
            $validated['ai_kb_id'] = null;
        }

        if (array_key_exists('channels', $validated)) {
            $validated['channels'] = array_map('intval', $validated['channels'] ?? []);
        }

        $chatbot->update($validated);

        if (array_key_exists('channels', $validated)) {
            $selectedChannelIds = $validated['channels'];
            $accounts = \App\Modules\Shared\Models\ChannelAccount::where('workspace_id', $wid)->get();
            foreach ($accounts as $account) {
                $meta = $account->meta_json ?? [];
                if (in_array((int) $account->id, $selectedChannelIds, true)) {
                    $meta['ai_chatbot_id'] = $chatbot->id;
                    $account->meta_json = $meta;
                    $account->save();
                } elseif (($meta['ai_chatbot_id'] ?? null) == $chatbot->id) {
                    unset($meta['ai_chatbot_id']);
                    $account->meta_json = $meta;
                    $account->save();
                }
            }
        }

        return back()->with('success', 'Chatbot updated.');
    }

    public function destroy(Request $request, AiChatbot $chatbot): RedirectResponse
    {
        $this->authorise($request, $chatbot);
        $wid = $this->workspaceId($request);

        $accounts = \App\Modules\Shared\Models\ChannelAccount::where('workspace_id', $wid)->get();
        foreach ($accounts as $account) {
            $meta = $account->meta_json ?? [];
            if (($meta['ai_chatbot_id'] ?? null) == $chatbot->id) {
                unset($meta['ai_chatbot_id']);
                $account->meta_json = $meta;
                $account->save();
            }
        }

        $chatbot->delete();

        return back()->with('success', 'Chatbot deleted.');
    }

    public function playground(Request $request, AiChatbot $chatbot): JsonResponse
    {
        $this->authorise($request, $chatbot);
        $request->validate([
            'message' => ['required', 'string', 'max:1000'],
            'history' => ['nullable', 'array'],
        ]);

        $wid = $this->workspaceId($request);

        try {
            // Build a synthetic inbound Message model (unsaved) for ChatbotRunner
            $fakeMessage = new Message;
            $fakeMessage->body = $request->message;
            $fakeMessage->direction = 'in';
            $fakeMessage->channel = 'playground';

            // Attach a minimal conversation with workspace context
            $fakeConversation = new Conversation;
            $fakeConversation->workspace_id = $this->workspaceId($request);
            $fakeConversation->id = 0;
            $fakeMessage->setRelation('conversation', $fakeConversation);

            $reply = app(ChatbotRunner::class)->run($chatbot, $fakeMessage);

            return response()->json([
                'reply' => $reply ?? $chatbot->fallback_reply ?? 'No response.',
            ]);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }
    }

    private function authorise(Request $request, AiChatbot $chatbot): void
    {
        abort_unless((int) $chatbot->workspace_id === $this->workspaceId($request), 403);
    }
}
