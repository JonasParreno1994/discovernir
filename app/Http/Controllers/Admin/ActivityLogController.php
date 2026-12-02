<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ActivityLogController extends Controller
{
    public function users(): Response
    {
        $events = AuditLog::query()->select('id', 'actor_id', 'organization_id', 'action', 'ip_address', 'created_at')
            ->where(fn ($query) => $query->whereNotNull('actor_id')
                ->orWhere('action', 'like', 'auth.%')->orWhere('action', 'like', 'request.%'))
            ->with(['actor:id,name', 'organization:id,name'])
            ->latest('id')->paginate(30);

        return Inertia::render('admin/activity-logs', ['tab' => 'users', 'events' => $events]);
    }

    public function cache(): Response
    {
        return Inertia::render('admin/activity-logs', [
            'tab' => 'cache',
            'events' => DB::table('cache_logs')->latest('id')->paginate(30)->through(function (\stdClass $event): \stdClass {
                $event->created_at = CarbonImmutable::parse($event->created_at)->toISOString();

                return $event;
            }),
        ]);
    }
}
