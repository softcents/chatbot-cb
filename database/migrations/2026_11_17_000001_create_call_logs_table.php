<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('call_logs')) {
            Schema::create('call_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('workspace_id')->default(1)->index();
                $table->unsignedBigInteger('user_id')->nullable()->index();
                $table->string('channel', 32)->default('messenger')->index(); // 'messenger', 'whatsapp', 'sip'
                $table->string('direction', 16)->default('inbound'); // 'inbound', 'outbound'
                $table->string('caller_number', 128)->nullable()->index(); // PSID or Phone
                $table->string('caller_name', 191)->nullable();
                $table->string('recipient_number', 128)->nullable();
                $table->string('status', 32)->default('ringing'); // 'ringing', 'completed', 'missed', 'rejected', 'failed', 'busy'
                $table->integer('duration')->default(0); // in seconds
                $table->string('call_id', 255)->nullable()->index();
                $table->unsignedBigInteger('conversation_id')->nullable()->index();
                $table->unsignedBigInteger('contact_id')->nullable()->index();
                $table->json('meta_json')->nullable();
                $table->timestamp('started_at')->nullable();
                $table->timestamp('ended_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('call_logs');
    }
};
