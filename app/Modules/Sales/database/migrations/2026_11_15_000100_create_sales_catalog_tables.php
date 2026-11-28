<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('sales_product_categories')) {
            Schema::create('sales_product_categories', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('workspace_id')->index();
                $table->unsignedBigInteger('parent_id')->nullable()->index();
                $table->string('name');
                $table->string('slug');
                $table->text('description')->nullable();
                $table->integer('sales_priority')->default(1); // 1 = Primary Priority
                $table->boolean('is_active')->default(true);
                $table->timestamps();

                $table->index(['workspace_id', 'sales_priority']);
            });
        }

        if (! Schema::hasTable('sales_products')) {
            Schema::create('sales_products', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('workspace_id')->index();
                $table->unsignedBigInteger('category_id')->index();
                $table->string('name');
                $table->string('slug');
                $table->text('description')->nullable();
                $table->json('features')->nullable();
                $table->json('pricing_json')->nullable();
                $table->json('packages_json')->nullable();
                $table->integer('sales_priority')->default(1); // 1 = Primary, 2 = Secondary
                $table->string('status')->default('active'); // active, inactive, coming_soon
                $table->json('target_customer_types')->nullable();
                $table->json('related_product_ids')->nullable();
                $table->json('alternative_product_ids')->nullable();
                $table->json('upsell_product_ids')->nullable();
                $table->text('ai_sales_instructions')->nullable();
                $table->text('media_url')->nullable();
                $table->timestamps();

                $table->index(['workspace_id', 'category_id', 'sales_priority'], 'sp_wid_cat_pri_idx');
            });
        }

        if (! Schema::hasTable('product_requirement_questions')) {
            Schema::create('product_requirement_questions', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('workspace_id')->index();
                $table->unsignedBigInteger('category_id')->nullable()->index();
                $table->unsignedBigInteger('product_id')->nullable()->index();
                $table->string('field_key'); // e.g. num_extensions, monthly_sms_volume
                $table->string('label');
                $table->text('question_text');
                $table->string('question_type')->default('text'); // text, number, select, boolean, date
                $table->json('options_json')->nullable();
                $table->boolean('is_required')->default(false);
                $table->integer('order')->default(0);
                $table->timestamps();

                $table->index(['workspace_id', 'category_id', 'order'], 'prq_wid_cat_order_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('product_requirement_questions');
        Schema::dropIfExists('sales_products');
        Schema::dropIfExists('sales_product_categories');
    }
};
