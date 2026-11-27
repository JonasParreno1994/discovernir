<?php

namespace App\Http\Controllers\Admin;

use App\Actions\AccountAdministration;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateAccountStatusRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AccountController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/accounts', ['accounts' => User::query()->orderBy('name')->paginate(20, ['id', 'name', 'email', 'status', 'email_verified_at', 'created_at'])]);
    }

    public function update(UpdateAccountStatusRequest $request, User $user, AccountAdministration $action): RedirectResponse
    {
        $action->update($request->user(), $user, $request->validated());

        return back()->with('success', 'Account status updated and sessions revoked.');
    }
}
