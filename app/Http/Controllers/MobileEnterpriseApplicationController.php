<?php

namespace App\Http\Controllers;

use App\Enums\EnterpriseApplicationStatus as Status;
use App\Enums\MembershipRole;
use App\Http\Requests\SaveEnterpriseApplicationRequest;
use App\Http\Resources\EnterpriseApplicationData;
use App\Models\EnterpriseApplication;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Services\EnterpriseApplications;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class MobileEnterpriseApplicationController extends Controller
{
    public function __construct(private EnterpriseApplications $applications) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $workspaces = $user->hasVerifiedEmail() ? OrganizationMembership::query()->eligibleEnterprise($user)
            ->with('organization:id,name')->orderBy('id')->get()->map(fn ($membership) => [
                'id' => $membership->organization_id, 'name' => $membership->organization->name, 'role' => $membership->role->value,
            ]) : [];

        return response()->json([
            'user' => MobileEnterpriseAuthController::userData($user),
            'canRegister' => $this->applications->canRegister($user),
            'workspaces' => $workspaces,
            'applications' => EnterpriseApplication::query()->where('user_id', $user->id)->with('lgu.province')
                ->latest('id')->paginate(15)->through(fn ($application) => [
                    ...EnterpriseApplicationData::summary($application),
                    'organization_id' => $application->status === Status::Approved ? $application->organization_id : null,
                ]),
        ]);
    }

    public function create(Request $request): JsonResponse
    {
        abort_unless($this->applications->canRegister($request->user()), 403);

        return response()->json([
            ...$this->applications->formOptions(),
            'representativeEmail' => $request->user()->email,
        ]);
    }

    public function store(SaveEnterpriseApplicationRequest $request): JsonResponse
    {
        $application = $this->applications->save($request->user(), $request->validated());

        return response()->json($this->details($application, $request->user()), 201);
    }

    public function show(Request $request, EnterpriseApplication $application): JsonResponse
    {
        Gate::forUser($request->user())->authorize('view', $application);

        return response()->json($this->details($application, $request->user()));
    }

    public function edit(Request $request, EnterpriseApplication $application): JsonResponse
    {
        Gate::forUser($request->user())->authorize('update', $application);

        return response()->json([
            ...$this->applications->formOptions($application),
            'application' => EnterpriseApplicationData::fields($application),
            'representativeEmail' => $request->user()->email,
        ]);
    }

    public function update(SaveEnterpriseApplicationRequest $request, EnterpriseApplication $application): JsonResponse
    {
        $application = $this->applications->save($request->user(), $request->validated(), $application);

        return response()->json($this->details($application, $request->user()));
    }

    /** @return array<string, mixed> */
    private function details(EnterpriseApplication $application, User $user): array
    {
        $application->load(['lgu.province', 'barangay', 'category']);
        $approvedOrganization = $application->status === Status::Approved ? $application->organization_id : null;

        return [
            'application' => [...EnterpriseApplicationData::fields($application), 'organization_id' => $approvedOrganization],
            'history' => $this->applications->history($application),
            'canOpenWorkspace' => $approvedOrganization && $user->hasVerifiedEmail()
                && OrganizationMembership::query()->eligibleEnterprise($user)->where('organization_id', $approvedOrganization)
                    ->where('role', MembershipRole::EnterpriseOwner)->exists(),
        ];
    }
}
