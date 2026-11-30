<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('application_approvals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained('visitor_applications')->cascadeOnDelete();
            $table->foreignId('approver_id')->constrained('users')->cascadeOnDelete();
            $table->tinyInteger('approval_step')->default(1)->comment('承認段階 (1:1次承認, 2:2次承認)');
            $table->enum('status', ['approved', 'rejected'])->comment('処理状態');
            $table->text('comment')->nullable()->comment('承認・却下コメント');
            $table->timestamp('acted_at')->useCurrent()->comment('処理日時');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_approvals');
    }
};
