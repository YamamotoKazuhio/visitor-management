<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up()
    {
        Schema::table('visitor_applications', function (Blueprint $table) {
            $table->dateTime('actual_start_at')->nullable()->after('end_at');
            $table->dateTime('actual_end_at')->nullable()->after('actual_start_at');
        });
    }

    public function down()
    {
        Schema::table('visitor_applications', function (Blueprint $table) {
            $table->dropColumn(['actual_start_at', 'actual_end_at']);
        });
    }
};
