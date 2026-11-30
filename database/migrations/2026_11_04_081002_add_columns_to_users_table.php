<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('employee_code')->unique()->after('id')->comment('社員番号');
            $table->foreignId('department_id')->nullable()->after('email')->constrained('departments')->nullOnDelete()->comment('所属部署ID');
            $table->enum('role', ['user', 'sys_approver', 'sys_manager'])->default('user')->after('department_id')->comment('ロール');
            $table->boolean('is_admin')->default(false)->after('role')->comment('管理者権限 (1:管理者, 0:一般)'); 
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['department_id']);
            $table->dropColumn(['employee_code', 'department_id', 'role', 'is_admin']); // 削除対象に追加
        });
    }
};