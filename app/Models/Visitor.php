<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Visitor extends Model
{
    use HasFactory;

    protected $fillable = [
        'application_id',
        'name',
        'phone',
        'transportation',
    ];

    public function application(): BelongsTo
    {
        return $this->belongsTo(VisitorApplication::class, 'application_id');
    }
}
