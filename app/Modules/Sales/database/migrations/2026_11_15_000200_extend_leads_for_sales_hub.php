<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('leads', function (Blueprint $table) {
            if (! Schema::hasColumn('leads', 'contact_id')) {
                $table->unsignedBigInteger('contact_id')->nullable()->after('workspace_id')->index();
            }
            if (! Schema::hasColumn('leads', 'conversation_id')) {
                $table->unsignedBigInteger('conversation_id')->nullable()->after('contact_id')->index();
            }
            if (! Schema::hasColumn('leads', 'product_id')) {
                $table->unsignedBigInteger('product_id')->nullable()->after('conversation_id')->index();
            }
            if (! Schema::hasColumn('leads', 'product_category_id')) {
                $table->unsignedBigInteger('product_category_id')->nullable()->after('product_id')->index();
            }
            if (! Schema::hasColumn('leads', 'company_name')) {
                $table->string('company_name')->nullable()->after('name');
            }
            if (! Schema::hasColumn('leads', 'designation')) {
                $table->string('designation')->nullable()->after('company_name');
            }
            if (! Schema::hasColumn('leads', 'business_type')) {
                $table->string('business_type')->nullable()->after('designation');
            }
            if (! Schema::hasColumn('leads', 'source_channel')) {
                $table->string('source_channel')->nullable()->after('business_type');
            }
            if (! Schema::hasColumn('leads', 'lead_type')) {
                $table->string('lead_type')->default('standard')->after('source_channel'); // standard, multiple, custom
            }
            if (! Schema::hasColumn('leads', 'quantity')) {
                $table->integer('quantity')->nullable()->after('lead_type');
            }
            if (! Schema::hasColumn('leads', 'budget')) {
                $table->string('budget')->nullable()->after('quantity');
            }
            if (! Schema::hasColumn('leads', 'expected_purchase_date')) {
                $table->date('expected_purchase_date')->nullable()->after('budget')->index();
            }
            if (! Schema::hasColumn('leads', 'lead_status')) {
                $table->string('lead_status')->default('new_lead')->after('expected_purchase_date')->index();
            }
            if (! Schema::hasColumn('leads', 'assigned_user_id')) {
                $table->unsignedBigInteger('assigned_user_id')->nullable()->after('lead_status')->index();
            }
            if (! Schema::hasColumn('leads', 'collected_requirements')) {
                $table->json('collected_requirements')->nullable()->after('assigned_user_id');
            }
            if (! Schema::hasColumn('leads', 'ai_summary')) {
                $table->text('ai_summary')->nullable()->after('collected_requirements');
            }
            if (! Schema::hasColumn('leads', 'internal_notes')) {
                $table->text('internal_notes')->nullable()->after('ai_summary');
            }
        });
    }

    public function down(): void
    {
        Schema::table('leads', function (Blueprint $table) {
            $cols = [
                'contact_id', 'conversation_id', 'product_id', 'product_category_id',
                'company_name', 'designation', 'business_type', 'source_channel',
                'lead_type', 'quantity', 'budget', 'expected_purchase_date',
                'lead_status', 'assigned_user_id', 'collected_requirements',
                'ai_summary', 'internal_notes',
            ];
            foreach ($cols as $col) {
                if (Schema::hasColumn('leads', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
