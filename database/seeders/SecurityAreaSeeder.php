<?php

namespace Database\Seeders;

use App\Models\SecurityArea;
use Illuminate\Database\Seeder;

class SecurityAreaSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $areas = [
            ['security_level' => 'B', 'department' => '総務部', 'area' => '本館', 'name' => '執務室'],
            ['security_level' => 'C', 'department' => '総務部', 'area' => '本館', 'name' => '秘書室'],
            ['security_level' => 'D', 'department' => '総務部', 'area' => '本館', 'name' => '役員室A'],
            ['security_level' => 'D', 'department' => '総務部', 'area' => '本館', 'name' => '役員室B'],
            ['security_level' => 'D', 'department' => '総務部', 'area' => '本館', 'name' => '役員室C'],
            ['security_level' => 'D', 'department' => '総務部', 'area' => '本館', 'name' => '社長室'],
            ['security_level' => 'B', 'department' => '営業部', 'area' => '本館', 'name' => '執務室'],
            ['security_level' => 'B', 'department' => '開発部', 'area' => '開発棟', 'name' => '執務室'],
            ['security_level' => 'C', 'department' => '開発部', 'area' => '開発棟', 'name' => '研究開発室'],
            ['security_level' => 'B', 'department' => '製造部', 'area' => '製造棟', 'name' => '執務室'],
            ['security_level' => 'C', 'department' => '製造部', 'area' => '製造棟', 'name' => '製造第１エリア'],
            ['security_level' => 'C', 'department' => '製造部', 'area' => '製造棟', 'name' => '製造第２エリア'],
            ['security_level' => 'C', 'department' => '製造部', 'area' => '製造棟', 'name' => '製造第３エリア'],
            ['security_level' => 'C', 'department' => 'システム部', 'area' => '開発棟', 'name' => '執務室'],
            ['security_level' => 'D', 'department' => 'システム部', 'area' => '開発棟', 'name' => 'サーバー室'],
            ['security_level' => 'D', 'department' => 'システム部', 'area' => '開発棟', 'name' => 'ネットワーク室'],
        ];

        foreach ($areas as $item) {
            SecurityArea::updateOrCreate(
                [
                    'department' => $item['department'],
                    'area' => $item['area'],
                    'name' => $item['name'],
                ],
                [
                    'code' => $item['security_level'],
                    'security_level' => $item['security_level'],
                    'description' => null,
                ]
            );
        }
    }
}