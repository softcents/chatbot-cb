<?php

namespace App\Modules\Sales\Commands;

use App\Modules\Leads\Models\Lead;
use App\Modules\Leads\Models\LeadActivity;
use App\Modules\Sales\Models\FollowupReminder;
use App\Modules\Shared\Models\Conversation;
use App\Modules\Shared\Models\Message;
use App\Modules\Shared\Services\ChannelManager;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class ProcessFollowupRemindersCommand extends Command
{
    protected $signature = 'sales:process-followups {--dry-run : Only log without sending messages}';
    protected $description = 'Process scheduled follow-up reminders and purchase-date-based automations';

    public function handle(ChannelManager $channelManager): int
    {
        $this->info('Starting follow-up reminders processing...');
        $dryRun = (bool) $this->option('dry-run');

        // 1. Identify and mark overdue reminders
        $overdueCount = FollowupReminder::where('status', 'pending')
            ->where('scheduled_at', '<', now()->subDays(2))
            ->update(['status' => 'overdue']);

        if ($overdueCount > 0) {
            $this->warn("Marked {$overdueCount} reminders as overdue.");
        }

        // 2. Fetch pending reminders due now
        $dueReminders = FollowupReminder::with(['lead', 'lead.conversation'])
            ->where('status', 'pending')
            ->where('scheduled_at', '<=', now())
            ->get();

        $this->info("Found {$dueReminders->count()} due reminders to process.");

        foreach ($dueReminders as $reminder) {
            $lead = $reminder->lead;
            if (! $lead) {
                $reminder->update(['status' => 'cancelled', 'notes' => 'Lead record not found.']);
                continue;
            }

            // Stop follow-ups if lead is already won, lost, or opted out
            if (in_array($lead->lead_status, ['won', 'lost', 'not_interested'], true)) {
                $reminder->update([
                    'status' => 'cancelled',
                    'notes' => "Cancelled because lead status is '{$lead->lead_status}'.",
                ]);
                $this->line("Reminder #{$reminder->id} cancelled (lead status: {$lead->lead_status}).");
                continue;
            }

            // Send notification to sales executive / LeadActivity
            $occurredAt = now();
            LeadActivity::create([
                'workspace_id' => $reminder->workspace_id,
                'lead_id' => $lead->id,
                'type' => 'note',
                'body' => "Follow-up due: Expected Purchase Date is " . ($reminder->expected_purchase_date ?: 'N/A') . ". Reminder message: " . ($reminder->message_template ?: 'Follow-up with customer'),
                'occurred_at' => $occurredAt,
            ]);

            // If dry-run, do not mark completed
            if ($dryRun) {
                $this->line("[DRY-RUN] Would process reminder #{$reminder->id} for Lead #{$lead->id} ({$lead->name})");
                continue;
            }

            // If configured with auto-messaging and active conversation
            $conversation = $lead->conversation;
            if ($conversation && ! empty($reminder->message_template) && $reminder->channel) {
                try {
                    $outMessage = Message::create([
                        'conversation_id' => $conversation->id,
                        'direction' => 'out',
                        'channel' => $conversation->channel,
                        'type' => 'text',
                        'body' => $reminder->message_template,
                        'payload' => [],
                        'status' => 'queued',
                        'sent_by' => 'bot',
                        'sent_at' => now(),
                    ]);

                    $driver = $channelManager->driver($conversation->channel);
                    $providerId = $driver->send($outMessage);
                    $outMessage->update(['status' => 'sent', 'provider_message_id' => $providerId]);
                    $conversation->update(['last_message_at' => now()]);
                } catch (\Throwable $e) {
                    Log::warning("ProcessFollowupRemindersCommand: failed to send auto-reply to conversation #{$conversation->id}", [
                        'error' => $e->getMessage(),
                    ]);
                }
            }

            $reminder->update([
                'status' => 'completed',
                'executed_at' => now(),
            ]);

            $this->info("Reminder #{$reminder->id} processed for Lead #{$lead->id} ({$lead->name}).");
        }

        $this->info('Follow-up reminder processing complete.');

        return self::SUCCESS;
    }
}
