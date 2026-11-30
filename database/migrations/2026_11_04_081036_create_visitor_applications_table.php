<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('visitor_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('applicant_id')->constrained('users')->cascadeOnDelete()->comment('申請者ID');
            $table->foreignId('host_id')->constrained('users')->cascadeOnDelete()->comment('対応予定者ID');
            $table->dateTime('start_at')->comment('対応予定開始日時');
            $table->dateTime('end_at')->comment('対応予定終了日時');
            $table->enum('security_area', ['A', 'B', 'C', 'D'])->comment('セキュリティエリア');
            $table->string('room_name')->comment('入室先具体的な部屋名');
            $table->string('company_name')->comment('代表者所属会社名');
            $table->enum('status', ['draft', 'pending', 'approved', 'rejected'])->default('pending')->comment('ステータス');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('visitor_applications');
    }
};
