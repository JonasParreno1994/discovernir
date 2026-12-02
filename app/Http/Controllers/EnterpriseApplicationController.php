<?php

namespace App\Http\Controllers;

use App\Enums\EnterpriseApplicationStatus as Status;
use App\Enums\MembershipRole;
use App\Http\Requests\DecideEnterpriseApplicationRequest;
use App\Http\Requests\SaveEnterpriseApplicationRequest;
use App\Models\EnterpriseApplication;
use App\Models\Lgu;
use App\Models\OrganizationMembership;
use App\Services\EnterpriseApplications;
use App\Services\LguApplications;
use App\Services\LguMapLocations;
use App\Services\OrganizationContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EnterpriseApplicationController extends Controller
{
    public function __construct(private EnterpriseApplications $applications, private OrganizationContext $context) {}

    public function index(Request $request): Response
    {
        return Inertia::render('enterprise/index', [
            'reviewMode' => false, 'statuses' => [], 'canRegister' => $this->applications->canRegister($request->user()),
            'applications' => EnterpriseApplication::query()->where('user_id', $request->user()->id)->with('lgu.province')
                ->latest('id')->paginate(15)->through($this->summary(...)),
        ]);
    }

    public function queue(Request $request): Response
    {
        Gate::authorize('viewQueue', EnterpriseApplication::class);
        $status = $request->validate(['status' => ['nullable', Rule::enum(Status::class)]])['status'] ?? null;

        return Inertia::render('enterprise/index', [
            'reviewMode' => true, 'statuses' => Status::cases(), 'status' => $status,
            'applications' => EnterpriseApplication::query()->where('lgu_id', $this->context->membership()->organization->lgu_id)
                ->when($status, fn ($query) => $query->where('status', $status))->with('lgu.province')
                ->orderByRaw("CASE WHEN status IN ('pending', 'verified') THEN 0 ELSE 1 END")
                ->latest('id')->paginate(20)->withQueryString()->through($this->summary(...)),
        ]);
    }

    public function create(Request $request): Response
    {
        abort_unless($this->applications->canRegister($request->user()), 403);

        return Inertia::render('enterprise/form', [...$this->applications->formOptions(), 'representativeEmail' => $request->user()->email]);
    }

    public function location(Lgu $lgu): JsonResponse
    {
        abort_unless($lgu->province->region->psgc_code === LguApplications::REGION_CODE, 404);

        return response()->json(LguMapLocations::forLgu($lgu));
    }

    public function store(SaveEnterpriseApplicationRequest $request): RedirectResponse
    {
        $application = $this->applications->save($request->user(), $request->validated());

        return to_route('enterprise.show', $application)->with('success', 'Application submitted to the selected LGU.');
    }

    public function show(EnterpriseApplication $application): Response
    {
        Gate::authorize('view', $application);

        return $this->detail($application, false);
    }

    public function review(EnterpriseApplication $application): Response
    {
        Gate::authorize('review', $application);

        return $this->detail($application, true);
    }

    public function edit(Request $request, EnterpriseApplication $application): Response
    {
        Gate::authorize('update', $application);

        return Inertia::render('enterprise/form', [...$this->applications->formOptions($application),
            'application' => $this->fields($application), 'representativeEmail' => $request->user()->email]);
    }

    public function update(SaveEnterpriseApplicationRequest $request, EnterpriseApplication $application): RedirectResponse
    {
        $this->applications->save($request->user(), $request->validated(), $application);

        return to_route('enterprise.show', $application)->with('success', 'Corrections submitted for LGU review.');
    }

    public function decide(DecideEnterpriseApplicationRequest $request, EnterpriseApplication $application): RedirectResponse
    {
        $this->applications->decide($request->user(), $application, $request->validated());

        return to_route('enterprise-reviews.show', $application)->with('success', 'Decision recorded.');
    }

    public function document(EnterpriseApplication $application, string $document): StreamedResponse
    {
        Gate::authorize(request()->routeIs('enterprise-reviews.document') ? 'review' : 'view', $application);
        $path = $document === 'permit' ? $application->permit_path : $application->authorization_path;
        $disk = Storage::disk(EnterpriseApplications::DISK);
        abort_unless($path && $disk->exists($path), 404);

        return $disk->download($path, $document.'.'.pathinfo($path, PATHINFO_EXTENSION), ['Content-Type' => 'application/octet-stream']);
    }

    public function workspace(Request $request, EnterpriseApplication $application): RedirectResponse
    {
        Gate::authorize('view', $application);
        abort_unless($application->status === Status::Approved, 403);
        $membership = OrganizationMembership::query()->eligible($request->user())->where('organization_id', $application->organization_id)
            ->where('role', MembershipRole::EnterpriseOwner)->firstOrFail();
        $request->session()->regenerate(true);
        $request->session()->put(['active_membership_id' => $membership->id, 'tourism_portal' => 'enterprise']);

        return to_route('dashboard');
    }

    /** @return array<string, mixed> */
    private function summary(EnterpriseApplication $application): array
    {
        return [
            ...$application->only(['reference', 'trade_name', 'establishment_type', 'is_example']),
            'status' => $application->status->value, 'lgu' => $application->lgu->name, 'province' => $application->lgu->province->name,
            'created_at' => $application->created_at->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function fields(EnterpriseApplication $application): array
    {
        return [...$this->summary($application), ...$application->only([
            'version', 'category_id', 'lgu_id', 'barangay_id', 'legal_name', 'address', 'latitude', 'longitude', 'business_phone', 'business_email',
            'representative_name', 'representative_position', 'representative_phone', 'submission_email', 'permit_number', 'accreditation_number',
        ]),
            'barangay' => $application->barangay->name, 'category' => $application->category->name,
            'permit_expires_on' => $application->permit_expires_on?->toDateString(), 'has_permit' => (bool) $application->permit_path,
            'accreditation_expires_on' => $application->accreditation_expires_on?->toDateString(), 'has_authorization' => (bool) $application->authorization_path,
            'has_directory_link' => $application->directory_listing_id !== null,
        ];
    }

    private function detail(EnterpriseApplication $application, bool $reviewMode): Response
    {
        $application->load(['lgu.province', 'barangay', 'category']);
        $decisions = $reviewMode && Gate::allows('decide', $application) ? array_keys($application->status->decisions()) : [];
        $directoryMatches = in_array('approve', $decisions, true)
            ? $this->applications->directoryMatches($application)->with(['publishedRevision', 'latestRevision'])->get()
                ->map(fn ($listing) => ['id' => $listing->id, 'title' => ($listing->publishedRevision ?? $listing->latestRevision)?->title,
                    'address' => ($listing->publishedRevision ?? $listing->latestRevision)?->data['address'] ?? null])
            : [];

        return Inertia::render('enterprise/show', [
            'reviewMode' => $reviewMode, 'application' => $this->fields($application),
            'history' => $this->applications->history($application), 'decisions' => $decisions,
            'directoryMatches' => $directoryMatches,
            'applicationMatches' => $reviewMode ? $this->applications->applicationMatches($application)->with('lgu.province')
                ->latest('id')->limit(10)->get()->map($this->summary(...)) : [],
            'canOpenWorkspace' => ! $reviewMode && $application->status === Status::Approved
                && OrganizationMembership::query()->eligible(request()->user())->where('organization_id', $application->organization_id)
                    ->where('role', MembershipRole::EnterpriseOwner)->exists(),
        ]);
    }
}
