<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            DepartmentSeeder::class,    // 1. 部署マスター
            SecurityAreaSeeder::class,  // 2. セキュリティエリア
        ]);
    }
}