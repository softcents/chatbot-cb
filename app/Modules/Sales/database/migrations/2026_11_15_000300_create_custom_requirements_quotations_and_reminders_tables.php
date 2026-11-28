<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('custom_requirements')) {
            Schema::create('custom_requirements', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('workspace_id')->index();
                $table->unsignedBigInteger('lead_id')->nullable()->index();
                $table->unsignedBigInteger('contact_id')->nullable()->index();
                $table->unsignedBigInteger('conversation_id')->nullable()->index();
                $table->string('title');
                $table->text('technical_details');
                $table->string('budget')->nullable();
                $table->date('expected_delivery_date')->nullable();
                $table->string('status')->default('pending_technical_review')->index(); // pending_technical_review, under_review, quotation_prepared, approved, rejected
                $table->unsignedBigInteger('reviewed_by_user_id')->nullable()->index();
                $table->text('review_notes')->nullable();
                $table->timestamps();

                $table->index(['workspace_id', 'status']);
            });
        }

        if (! Schema::hasTable('custom_quotations')) {
            Schema::create('custom_quotations', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('workspace_id')->index();
                $table->unsignedBigInteger('custom_requirement_id')->nullable()->index();
                $table->unsignedBigInteger('lead_id')->nullable()->index();
                $table->string('quotation_number')->unique();
                $table->json('items_json'); // array of [{description, qty, unit_price, total}]
                $table->decimal('subtotal', 12, 2);
                $table->decimal('tax', 12, 2)->default(0);
                $table->decimal('total_amount', 12, 2);
                $table->string('currency')->default('BDT');
                $table->date('validity_date')->nullable();
                $table->text('notes')->nullable();
                $table->string('status')->default('draft')->index(); // draft, sent, accepted, declined, expired
                $table->timestamp('sent_at')->nullable();
                $table->timestamps();

                $table->index(['workspace_id', 'status']);
            });
        }

        if (! Schema::hasTable('followup_reminders')) {
            Schema::create('followup_reminders', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('workspace_id')->index();
                $table->unsignedBigInteger('lead_id')->index();
                $table->unsignedBigInteger('assigned_user_id')->nullable()->index();
                $table->date('expected_purchase_date')->nullable()->index();
                $table->dateTime('scheduled_at')->index();
                $table->string('channel')->nullable(); // messenger, whatsapp, email, phone
                $table->string('reminder_type')->default('purchase_date'); // purchase_date, general_followup, custom_quotation
                $table->string('status')->default('pending')->index(); // pending, completed, cancelled, overdue
                $table->text('message_template')->nullable();
                $table->text('notes')->nullable();
                $table->timestamp('executed_at')->nullable();
                $table->timestamps();

                $table->index(['workspace_id', 'scheduled_at', 'status']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('followup_reminders');
        Schema::dropIfExists('custom_quotations');
        Schema::dropIfExists('custom_requirements');
    }
};
