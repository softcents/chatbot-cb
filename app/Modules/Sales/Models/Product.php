<?php

namespace App\Modules\Sales\Models;

use App\Models\Workspace;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    protected $table = 'sales_products';

    protected $fillable = [
        'workspace_id',
        'category_id',
        'name',
        'slug',
        'description',
        'features',
        'pricing_json',
        'packages_json',
        'sales_priority',
        'status',
        'target_customer_types',
        'related_product_ids',
        'alternative_product_ids',
        'upsell_product_ids',
        'ai_sales_instructions',
        'media_url',
    ];

    protected $casts = [
        'features' => 'array',
        'pricing_json' => 'array',
        'packages_json' => 'array',
        'sales_priority' => 'integer',
        'target_customer_types' => 'array',
        'related_product_ids' => 'array',
        'alternative_product_ids' => 'array',
        'upsell_product_ids' => 'array',
    ];

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(ProductCategory::class, 'category_id');
    }

    public function requirementQuestions(): HasMany
    {
        return $this->hasMany(ProductRequirementQuestion::class, 'product_id')->orderBy('order');
    }
}
