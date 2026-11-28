<?php

namespace App\Modules\Sales\Models;

use App\Models\Workspace;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProductCategory extends Model
{
    protected $table = 'sales_product_categories';

    protected $fillable = [
        'workspace_id',
        'parent_id',
        'name',
        'slug',
        'description',
        'sales_priority',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'sales_priority' => 'integer',
    ];

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(ProductCategory::class, 'parent_id');
    }

    public function subcategories(): HasMany
    {
        return $this->hasMany(ProductCategory::class, 'parent_id');
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'category_id')->orderBy('sales_priority');
    }

    public function requirementQuestions(): HasMany
    {
        return $this->hasMany(ProductRequirementQuestion::class, 'category_id')->orderBy('order');
    }

    public function questions(): HasMany
    {
        return $this->requirementQuestions();
    }

    public function leads(): HasMany
    {
        return $this->hasMany(\App\Modules\Leads\Models\Lead::class, 'product_category_id');
    }
}
