<?php

namespace App\Modules\Leads\Models;

use App\Modules\Shared\Models\Contact;
use App\Support\Concerns\MasksDemoData;
use Database\Factories\LeadFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Lead extends Model
{
    use HasFactory, MasksDemoData;

    protected static function newFactory()
    {
        return LeadFactory::new();
    }

    protected $table = 'leads';

    /**
     * Scraped-lead PII masked in demo mode (see App\Support\Concerns\MasksDemoData).
     *
     * @return array<string, string>
     */
    protected function demoMask(): array
    {
        return [
            'name' => 'name',
            'phone' => 'phone',
            'email' => 'email',
            'website' => 'redact',
            'address' => 'redact',
            'lat' => 'null',
            'lng' => 'null',
        ];
    }

    protected $fillable = [
        'workspace_id', 'contact_id', 'conversation_id', 'product_id', 'product_category_id',
        'name', 'phone', 'email', 'company_name', 'designation', 'business_type', 'source_channel',
        'website', 'address', 'city', 'country', 'lat', 'lng', 'category', 'rating', 'review_count',
        'google_place_id', 'whatsapp_status', 'pushed_to_contacts', 'stage_id', 'board_position',
        'stage_changed_at', 'score', 'score_band', 'score_breakdown', 'scored_at',
        'next_follow_up_at', 'last_activity_at', 'lead_type', 'quantity', 'budget',
        'expected_purchase_date', 'lead_status', 'assigned_user_id', 'collected_requirements',
        'ai_summary', 'internal_notes',
    ];

    protected function casts(): array
    {
        return [
            'pushed_to_contacts' => 'boolean',
            'rating' => 'float',
            'score' => 'integer',
            'score_breakdown' => 'array',
            'collected_requirements' => 'array',
            'board_position' => 'integer',
            'scored_at' => 'datetime',
            'stage_changed_at' => 'datetime',
            'next_follow_up_at' => 'datetime',
            'last_activity_at' => 'datetime',
            'expected_purchase_date' => 'date',
        ];
    }

    /** Follow-up history, newest first. */
    public function activities(): HasMany
    {
        return $this->hasMany(LeadActivity::class)->latest('occurred_at')->latest('id');
    }

    /** Follow-up due now or in the past. */
    public function scopeFollowUpDue(Builder $query): Builder
    {
        return $query->whereNotNull('next_follow_up_at')->where('next_follow_up_at', '<=', now());
    }

    public function stage(): BelongsTo
    {
        return $this->belongsTo(LeadPipelineStage::class, 'stage_id');
    }

    /**
     * Set when the lead is pushed to contacts. Automations act on contacts, so a
     * lead without one cannot drive a pipeline automation.
     */
    public function contact(): HasOne
    {
        return $this->hasOne(Contact::class, 'lead_id');
    }

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(\App\Modules\Shared\Models\Conversation::class, 'conversation_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(\App\Modules\Sales\Models\Product::class, 'product_id');
    }

    public function productCategory(): BelongsTo
    {
        return $this->belongsTo(\App\Modules\Sales\Models\ProductCategory::class, 'product_category_id');
    }

    public function customRequirements(): HasMany
    {
        return $this->hasMany(\App\Modules\Sales\Models\CustomRequirement::class, 'lead_id');
    }

    public function followupReminders(): HasMany
    {
        return $this->hasMany(\App\Modules\Sales\Models\FollowupReminder::class, 'lead_id');
    }

    public function assignedUser(): BelongsTo
    {
        return $this->belongsTo(\App\Models\User::class, 'assigned_user_id');
    }

    /** Board order: highest score first within a stage, newest as the tiebreak. */
    public function scopeBoardOrdered(Builder $query): Builder
    {
        return $query->orderBy('board_position')
            ->orderByDesc('score')
            ->orderByDesc('id');
    }
}
