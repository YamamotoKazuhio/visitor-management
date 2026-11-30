<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SecurityArea extends Model
{
    use HasFactory;

    /**
     * 一括代入可能な属性
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'code',
        'security_level',
        'department',
        'area',
        'name',
        'description',
    ];
}

class MeetingRoom extends Model
{
    use HasFactory;

    /**
     * 会議室予約管理DBの接続名
     *
     * @var string
     */
    protected $connection = 'conference_room';

    /**
     * 対象テーブル名
     *
     * @var string
     */
    protected $table = 'meeting_rooms';
}