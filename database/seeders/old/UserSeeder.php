<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // ① 開発部・一般ユーザー（申請者）
        User::updateOrCreate(
            ['employee_code' => 'EMP1001'],
            [
                'name' => '開発 太郎',
                'email' => 'dev_taro@example.com',
                'password' => Hash::make('Passw0rd!'),
                'department_id' => 1, // 開発部
                'role' => 'user',
            ]
        );

        // ② 営業部・他部署ユーザー（エリアB承認者対象）
        User::updateOrCreate(
            ['employee_code' => 'EMP2001'],
            [
                'name' => '営業 次郎',
                'email' => 'sales_jiro@example.com',
                'password' => Hash::make('Passw0rd!'),
                'department_id' => 2, // 営業部
                'role' => 'user',
            ]
        );

        // ③ システム部・入室許可担当者（エリアC/D 1次承認者）
        User::updateOrCreate(
            ['employee_code' => 'EMP3001'],
            [
                'name' => 'システム 担当者',
                'email' => 'sys_appr@example.com',
                'password' => Hash::make('Passw0rd!'),
                'department_id' => 3, // システム部
                'role' => 'sys_approver',
            ]
        );

        // ④ システム部・部長（エリアD 2次承認者）
        User::updateOrCreate(
            ['employee_code' => 'EMP3000'],
            [
                'name' => 'システム 部長',
                'email' => 'sys_mgr@example.com',
                'password' => Hash::make('Passw0rd!'),
                'department_id' => 3, // システム部
                'role' => 'sys_manager',
            ]
        );

        // ⑤ システム部・管理者権限があるユーザー
        User::updateOrCreate(
            ['employee_code' => 'EMP3002'],
            [
                'name' => 'システム 管理者',
                'email' => 'admin@example.com',
                'password' => Hash::make('Passw0rd!'),
                'department_id' => 3, // システム部
                'is_admin' => 1,
                'role' => 'user',
            ]
        );

        // ⑥ システム部・ユーザー（テスト用）
        User::updateOrCreate(
            ['employee_code' => 'EMP3003'],
            [
                'name' => 'test',
                'email' => 'test@example.com',
                'password' => Hash::make('Passw0rd!'),
                'department_id' => 3, // システム部
                'is_admin' => 1,
                'role' => 'user',
            ]
        );
    }
}