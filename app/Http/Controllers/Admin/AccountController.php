<?php

namespace App\Http\Controllers\Admin;

use App\Actions\AccountAdministration;
use App\Actions\AccountProfile;
use App\Enums\OrganizationType;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreAccountRequest;
use App\Http\Requests\UpdateAccountDetailsRequest;
use App\Http\Requests\UpdateAccountStatusRequest;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class AccountController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'type' => ['nullable', Rule::in(['lgu', 'enterprise', 'tourist'])],
        ]);
        $search = $filters['search'] ?? '';
        $type = $filters['type'] ?? '';
        $lguRoles = fn (Builder $query) => $query->whereIn('role', OrganizationType::Lgu->roles());
        $enterpriseRoles = fn (Builder $query) => $query->whereIn('role', OrganizationType::Enterprise->roles());

        $accounts = User::query()->select('id', 'name', 'email', 'email_verified_at', 'status')->withExists([
            'lguApplications',
            'enterpriseApplications',
            'touristProfile',
            'protectedAdminMemberships',
            'memberships as lgu_membership_exists' => $lguRoles,
            'memberships as enterprise_membership_exists' => $enterpriseRoles,
        ]);
        if ($search !== '') {
            $pattern = '%'.addcslashes($search, '\\%_').'%';
            $accounts->where(fn (Builder $query) => $query->where('name', 'ilike', $pattern)->orWhere('email', 'ilike', $pattern));
        }
        match ($type) {
            'lgu' => $accounts->where(fn (Builder $query) => $query->has('lguApplications')->orWhereHas('memberships', $lguRoles)),
            'enterprise' => $accounts->where(fn (Builder $query) => $query->has('enterpriseApplications')->orWhereHas('memberships', $enterpriseRoles)),
            'tourist' => $accounts->has('touristProfile'),
            default => null,
        };

        $administrator = $request->user();
        $canManagePlatform = Gate::allows('manage-platform');

        return Inertia::render('admin/accounts', [
            'filters' => ['search' => $search, 'type' => $type],
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
            'accounts' => $accounts->orderBy('name')->orderBy('id')->paginate(20)->appends($filters)
                ->through(function (User $user) use ($administrator, $canManagePlatform): array {
                    // withExists() columns, not model attributes.
                    $protected = (bool) $user->getAttribute('protected_admin_memberships_exists');
                    $canManage = $user->isNot($administrator) && (! $protected || $canManagePlatform);
                    $types = array_keys(array_filter([
                        'lgu' => $user->getAttribute('lgu_applications_exists') || $user->getAttribute('lgu_membership_exists'),
                        'enterprise' => $user->getAttribute('enterprise_applications_exists') || $user->getAttribute('enterprise_membership_exists'),
                        'tourist' => (bool) $user->getAttribute('tourist_profile_exists'),
                        'administrator' => $protected,
                    ]));

                    return [
                        'id' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                        'email_verified' => $user->hasVerifiedEmail(),
                        'status' => $user->status,
                        'types' => $types,
                        'can_edit' => $canManage,
                        'can_update_status' => $canManage,
                        'can_delete' => $user->isNot($administrator) && ! $protected,
                    ];
                }),
        ]);
    }

    public function store(StoreAccountRequest $request, AccountAdministration $action): RedirectResponse
    {
        $skipEmailVerification = $request->boolean('skip_email_verification');
        $user = $action->createTourist($request->user(), $request->safe()->only(['name', 'email', 'password']), $skipEmailVerification);

        if ($skipEmailVerification) {
            return back()->with('success', 'Tourist account created. Email verification skipped.');
        }

        rescue(fn () => $user->sendEmailVerificationNotification());

        return back()->with('success', 'Tourist account created. Email confirmation is required.');
    }

    public function update(UpdateAccountStatusRequest $request, User $user, AccountAdministration $action): RedirectResponse
    {
        $action->update($request->user(), $user, $request->validated());

        return back()->with('success', 'Account status updated and sessions revoked.');
    }

    public function updateDetails(UpdateAccountDetailsRequest $request, User $user, AccountAdministration $action): RedirectResponse
    {
        $updated = $action->updateDetails(
            $request->user(),
            $user,
            $request->safe()->only(['name', 'email', 'password']),
            $request->boolean('skip_email_verification'),
        );

        if ($updated->wasChanged('email') && ! $updated->hasVerifiedEmail()) {
            rescue(fn () => $updated->sendEmailVerificationNotification());

            return back()->with('success', 'Account updated. The new email requires confirmation.');
        }

        return back()->with('success', 'Account updated.');
    }

    public function destroy(Request $request, User $user, AccountProfile $profile): RedirectResponse
    {
        $profile->delete($user, $request->user());

        return back()->with('success', 'Account deleted.');
    }
}
