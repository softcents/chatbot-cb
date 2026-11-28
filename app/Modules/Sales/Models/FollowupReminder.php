<?php

namespace App\Modules\Sales\Models;

use App\Models\User;
use App\Models\Workspace;
use App\Modules\Leads\Models\Lead;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FollowupReminder extends Model
{
    protected $table = 'followup_reminders';

    protected $fillable = [
        'workspace_id',
        'lead_id',
        'assigned_user_id',
        'expected_purchase_date',
        'scheduled_at',
        'channel',
        'reminder_type',
        'status',
        'message_template',
        'notes',
        'executed_at',
    ];

    protected $casts = [
        'expected_purchase_date' => 'date',
        'scheduled_at' => 'datetime',
        'executed_at' => 'datetime',
    ];

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Lead::class);
    }

    public function assignedUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_user_id');
    }
}
