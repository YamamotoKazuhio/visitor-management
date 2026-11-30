<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('security_areas', function (Blueprint $table) {
            $table->id();
            $table->string('code'); // エリアコード (A, B, C など)
            $table->string('name');           // エリア名称
            $table->text('description')->nullable(); // 説明・詳細
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('security_areas');
    }
};
