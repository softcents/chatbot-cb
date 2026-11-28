<?php

namespace App\Modules\Sales\Models;

use App\Models\Workspace;
use App\Modules\Leads\Models\Lead;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomQuotation extends Model
{
    protected $table = 'custom_quotations';

    protected $fillable = [
        'workspace_id',
        'custom_requirement_id',
        'lead_id',
        'quotation_number',
        'items_json',
        'subtotal',
        'tax',
        'total_amount',
        'currency',
        'validity_date',
        'notes',
        'status',
        'sent_at',
    ];

    protected $casts = [
        'items_json' => 'array',
        'subtotal' => 'decimal:2',
        'tax' => 'decimal:2',
        'total_amount' => 'decimal:2',
        'validity_date' => 'date',
        'sent_at' => 'datetime',
    ];

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function customRequirement(): BelongsTo
    {
        return $this->belongsTo(CustomRequirement::class, 'custom_requirement_id');
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Lead::class);
    }
}
