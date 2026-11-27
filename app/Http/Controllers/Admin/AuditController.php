<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Inertia\Inertia;
use Inertia\Response;

class AuditController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/audit', ['events' => AuditLog::query()->with(['actor:id,name', 'organization:id,name'])->latest('id')->paginate(30)]);
    }
}
