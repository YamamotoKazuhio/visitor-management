<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ApplicationApproval extends Model
{
    use HasFactory;

    protected $fillable = [
        'application_id',
        'approver_id',
        'approval_step',
        'status',
        'comment',
        'acted_at',
    ];

    public function application(): BelongsTo
    {
        return $this->belongsTo(VisitorApplication::class, 'application_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approver_id');
    }
}

 