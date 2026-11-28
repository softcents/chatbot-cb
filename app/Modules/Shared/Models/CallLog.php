<?php

namespace App\Modules\Shared\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CallLog extends Model
{
    use HasFactory;

    protected $table = 'call_logs';

    protected $fillable = [
        'workspace_id',
        'user_id',
        'channel',
        'direction',
        'caller_number',
        'caller_name',
        'recipient_number',
        'status',
        'duration',
        'call_id',
        'conversation_id',
        'contact_id',
        'meta_json',
        'started_at',
        'ended_at',
    ];

    protected $casts = [
        'meta_json' => 'array',
        'started_at' => 'datetime',
        'ended_at' => 'datetime',
        'duration' => 'integer',
    ];

    public function conversation()
    {
        return $this->belongsTo(Conversation::class);
    }

    public function contact()
    {
        return $this->belongsTo(Contact::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
