<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VisitorApplication extends Model
{
    use HasFactory;

    protected $fillable = [
        'applicant_id',
        'host_id',
        'start_at',
        'end_at',
        'actual_start_at',
        'actual_end_at',
        'security_area',
        'room_name',
        'company_name',
        'status',
    ];

    public function applicant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'applicant_id');
    }

    public function host(): BelongsTo
    {
        return $this->belongsTo(User::class, 'host_id');
    }

    public function visitors(): HasMany
    {
        return $this->hasMany(Visitor::class, 'application_id');
    }

    public function approvals(): HasMany
    {
        return $this->hasMany(ApplicationApproval::class, 'application_id');
    }
}