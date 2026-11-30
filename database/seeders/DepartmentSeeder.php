<?php

namespace Database\Seeders;

use App\Models\Department;
use Illuminate\Database\Seeder;

class DepartmentSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $departments = [
            ['id' => 1, 'name' => '開発部'],
            ['id' => 2, 'name' => '営業部'],
            ['id' => 3, 'name' => 'システム部'],
            ['id' => 4, 'name' => '総務部'],
        ];

        foreach ($departments as $dept) {
            Department::updateOrCreate(['id' => $dept['id']], $dept);
        }
    }
}

