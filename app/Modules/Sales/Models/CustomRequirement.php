<?php

namespace App\Modules\Sales\Models;

use App\Models\User;
use App\Models\Workspace;
use App\Modules\Leads\Models\Lead;
use App\Modules\Shared\Models\Contact;
use App\Modules\Shared\Models\Conversation;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CustomRequirement extends Model
{
    protected $table = 'custom_requirements';

    protected $fillable = [
        'workspace_id',
        'lead_id',
        'contact_id',
        'conversation_id',
        'title',
        'technical_details',
        'budget',
        'expected_delivery_date',
        'status',
        'reviewed_by_user_id',
        'review_notes',
    ];

    protected $casts = [
        'expected_delivery_date' => 'date',
    ];

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Lead::class);
    }

    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class);
    }

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by_user_id');
    }

    public function quotations(): HasMany
    {
        return $this->hasMany(CustomQuotation::class, 'custom_requirement_id');
    }
}
