<?php

namespace App\Modules\Sales\Models;

use App\Models\Workspace;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductRequirementQuestion extends Model
{
    protected $table = 'product_requirement_questions';

    protected $fillable = [
        'workspace_id',
        'category_id',
        'product_id',
        'field_key',
        'label',
        'question_text',
        'question_type',
        'options_json',
        'is_required',
        'order',
    ];

    protected $casts = [
        'options_json' => 'array',
        'is_required' => 'boolean',
        'order' => 'integer',
    ];

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(ProductCategory::class, 'category_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }
}
