<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('visitors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained('visitor_applications')->cascadeOnDelete()->comment('申請ID');
            $table->string('name')->comment('来訪者氏名');
            $table->string('phone')->comment('連絡先TEL');
            $table->enum('transportation', ['train', 'bus', 'taxi', 'car', 'walk'])->comment('来訪手段');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('visitors');
    }
};
