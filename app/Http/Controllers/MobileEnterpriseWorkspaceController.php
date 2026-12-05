<?php

namespace App\Http\Controllers;

use App\Models\OrganizationMembership;
use App\Services\EnterpriseGuestActivity;
use App\Services\EnterpriseReservations;
use App\Services\OrganizationContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class MobileEnterpriseWorkspaceController extends Controller
{
    public function __invoke(Request $request, OrganizationContext $context, EnterpriseGuestActivity $activity, EnterpriseReservations $bookings): JsonResponse
    {
        $membership = $context->membership();
        abort_unless($membership !== null, 403);
        $organization = $membership->organization;
        $canManage = $context->hasEnterpriseApplicationApproval();
        $canRecordGuests = $context->canRecordGuestVisits($membership);
        $date = today('Asia/Manila');
        $arrivals = $canRecordGuests ? $activity->totals($organization->id, $date->toDateString()) : null;

        return response()->json([
            'organization' => $organization->only(['id', 'name']),
            'canManage' => $canManage,
            'canManageMembers' => Gate::forUser($request->user())->allows('manage', [OrganizationMembership::class, $organization]),
            'canRecordGuestVisits' => $canRecordGuests,
            'date' => $date->format('l, F j, Y'),
            'checkedIn' => $arrivals['checkedIn'] ?? 0,
            'arrivals' => ['today' => $arrivals['today'] ?? 0, 'total' => $arrivals['total'] ?? 0],
            'pendingReservations' => $canManage ? $bookings->pendingCount($organization->id) : null,
        ]);
    }
}
