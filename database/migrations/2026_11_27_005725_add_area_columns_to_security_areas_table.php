<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('security_areas', function (Blueprint $table) {
            $table->string('security_level', 50)->nullable()->after('code');
            $table->string('department', 100)->nullable()->after('security_level');
            $table->string('area', 100)->nullable()->after('department');
        });
    }

    public function down(): void
    {
        Schema::table('security_areas', function (Blueprint $table) {
            $table->dropColumn(['security_level', 'department', 'area']);
        });
    }
};