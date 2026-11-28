<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\FollowupReminder;
use App\Modules\Shared\Models\Message;
use App\Modules\Shared\Services\ChannelManager;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class FollowupCalendarController extends Controller
{
    private function workspaceId(Request $request): int
    {
        return (int) ($request->user()->current_workspace_id ?? $request->user()->workspace_id);
    }

    public function index(Request $request): Response
    {
        $wid = $this->workspaceId($request);

        $reminders = FollowupReminder::where('workspace_id', $wid)
            ->with(['lead', 'lead.contact', 'lead.product'])
            ->orderBy('scheduled_at')
            ->paginate(50);

        return Inertia::render('Sales/Calendar/Index', [
            'reminders' => $reminders,
        ]);
    }

    public function update(Request $request, FollowupReminder $reminder): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        abort_unless($reminder->workspace_id === $wid, 403);

        $validated = $request->validate([
            'scheduled_at' => 'required|date',
            'status' => 'required|in:pending,completed,cancelled,overdue',
            'notes' => 'nullable|string',
            'message_template' => 'nullable|string',
        ]);

        $reminder->update($validated);

        return redirect()->back()->with('success', 'Reminder updated.');
    }

    public function executeNow(Request $request, FollowupReminder $reminder, ChannelManager $channelManager): RedirectResponse
    {
        $wid = $this->workspaceId($request);
        abort_unless($reminder->workspace_id === $wid, 403);

        $lead = $reminder->lead;
        $conversation = $lead?->conversation;

        if ($conversation && ! empty($reminder->message_template)) {
            try {
                $outMessage = Message::create([
                    'conversation_id' => $conversation->id,
                    'direction' => 'out',
                    'channel' => $conversation->channel,
                    'type' => 'text',
                    'body' => $reminder->message_template,
                    'payload' => [],
                    'status' => 'queued',
                    'sent_by' => 'agent',
                    'sent_at' => now(),
                ]);

                $driver = $channelManager->driver($conversation->channel);
                $providerId = $driver->send($outMessage);
                $outMessage->update(['status' => 'sent', 'provider_message_id' => $providerId]);
                $conversation->update(['last_message_at' => now()]);
            } catch (\Throwable $e) {
                return redirect()->back()->with('error', 'Failed to dispatch follow-up message: ' . $e->getMessage());
            }
        }

        $reminder->update([
            'status' => 'completed',
            'executed_at' => now(),
        ]);

        return redirect()->back()->with('success', 'Follow-up executed successfully.');
    }
}
