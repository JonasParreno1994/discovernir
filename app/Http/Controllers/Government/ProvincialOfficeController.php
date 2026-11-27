<?php

namespace App\Http\Controllers\Government;

use App\Actions\ProvisionProvincialOffice;
use App\Enums\MembershipStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ProvisionProvincialOfficeRequest;
use App\Models\Organization;
use App\Services\GovernmentScope;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ProvincialOfficeController extends Controller
{
    public function index(GovernmentScope $scope): Response
    {
        Gate::authorize('provision-provincial-offices');
        $provinces = $scope->provinces()->orderBy('name')->get(['id', 'psgc_code', 'name']);
        $offices = $scope->provincialOffices()
            ->withCount([
                'memberships as pending_memberships_count' => fn ($query) => $query->where('status', MembershipStatus::Pending),
                'invitations as active_invitations_count' => fn ($query) => $query->whereNull('accepted_at')->whereNull('revoked_at')->where('expires_at', '>', now()),
            ])->get()->keyBy('province_id');

        return Inertia::render('government/provincial-offices/index', [
            'provinces' => $provinces->map(function ($province) use ($offices) {
                /** @var Organization|null $office */
                $office = $offices->get($province->id);

                return [
                    'id' => $province->id,
                    'psgc_code' => $province->psgc_code,
                    'name' => $province->name,
                    'office' => $office ? [
                        'id' => $office->id,
                        'name' => $office->name,
                        'is_active' => $office->is_active,
                        'verification_status' => $office->verification_status->value,
                        'pending_memberships_count' => (int) $office->getAttribute('pending_memberships_count'),
                        'active_invitations_count' => (int) $office->getAttribute('active_invitations_count'),
                    ] : null,
                ];
            })->values(),
        ]);
    }

    public function store(ProvisionProvincialOfficeRequest $request, ProvisionProvincialOffice $action): RedirectResponse
    {
        $action->handle($request->user(), [
            'province_id' => $request->integer('province_id'),
            'officer_email' => $request->string('officer_email')->toString(),
        ]);

        return to_route('government.provincial-offices.index')->with('success', 'Provincial Tourism invitation queued. The officer must set their own password, verify their email, accept the invitation and await NIR membership approval.');
    }
}
