<?php

namespace App\Http\Controllers;

use App\Http\Requests\RegisterTouristRequest;
use App\Http\Requests\SaveTouristPreferencesRequest;
use App\Http\Requests\StartTouristTripRequest;
use App\Http\Requests\UpdateTouristOriginRequest;
use App\Models\TouristTrip;
use App\Models\User;
use App\Services\LguApplications;
use App\Services\OrganizationContext;
use App\Services\TouristRecommendations;
use BaconQrCode\Renderer\GDLibRenderer;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class TouristAccountController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('tourist/register', [
            'documentTypes' => RegisterTouristRequest::DOCUMENT_TYPES,
            'maxCompanions' => RegisterTouristRequest::MAX_COMPANIONS,
            'today' => now('Asia/Manila')->toDateString(),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]);
    }

    public function store(RegisterTouristRequest $request, OrganizationContext $context): RedirectResponse
    {
        try {
            $user = DB::transaction(function () use ($request) {
                $user = User::query()->create($request->safe()->only(['name', 'email', 'password']));
                $birthdate = $request->validated('birthdate');
                $today = now('Asia/Manila')->toDateString();
                $age = (int) substr($today, 0, 4) - (int) substr($birthdate, 0, 4)
                    - (int) (substr($today, 5) < substr($birthdate, 5));
                $user->touristProfile()->create([
                    'origin' => $request->validated('origin'),
                    'companions' => $request->validated('companions', []),
                    'registration_details' => [
                        'birthdate' => $birthdate,
                        'contact_number' => $request->validated('contact_number'),
                        'age_at_registration' => $age,
                    ],
                    'visit_code' => Str::uuid()->toString(),
                ]);

                return $user;
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'This email is already in use.']);
        }

        Auth::login($user);
        $context->startTouristPortal();
        $request->session()->forget('url.intended');
        rescue(fn () => $user->sendEmailVerificationNotification());

        return to_route('verification.notice');
    }

    public function show(Request $request, TouristRecommendations $recommendations, LguApplications $applications): Response
    {
        $profile = $request->user()->touristProfile()->first();
        abort_unless($profile !== null, 403);
        $today = now('Asia/Manila')->toDateString();
        $currentTripId = $profile->tripOn($today);
        $trips = $profile->trips()->latest('id')->get()
            ->map(fn (TouristTrip $trip) => [
                'id' => $trip->id,
                'startedOn' => $trip->created_at->setTimezone('Asia/Manila')->toDateString(),
                'travelStartDate' => $trip->travel_start_date?->toDateString(),
                'travelEndDate' => $trip->travel_end_date?->toDateString(),
                'companionNames' => array_column($trip->companions, 'name'),
            ]);
        $visitCode = $request->user()->hasVerifiedEmail() ? $profile->visit_code : null;
        $qr = $visitCode
            ? (new Writer(new ImageRenderer(new RendererStyle(256), new SvgImageBackEnd)))->writeString($visitCode)
            : null;

        return Inertia::render('tourist/account', [
            'origin' => $profile->origin,
            'companionNames' => $trips->firstWhere('id', $currentTripId)['companionNames']
                ?? ($trips->isEmpty() ? array_column($profile->companions ?? [], 'name') : []),
            'currentTripId' => $currentTripId,
            'trips' => $trips,
            'registrationTrip' => $profile->companions === null ? null : [
                'startedOn' => $profile->created_at->setTimezone('Asia/Manila')->toDateString(),
                'companionNames' => array_column($profile->companions, 'name'),
            ],
            'maxCompanions' => StartTouristTripRequest::MAX_COMPANIONS,
            'today' => $today,
            'visitCode' => $visitCode,
            'visitQr' => $qr ? 'data:image/svg+xml;base64,'.base64_encode($qr) : null,
            'preferences' => $profile->preferences,
            'preferenceOptions' => $recommendations->options($applications),
            'recommendations' => $recommendations->ranked($profile->preferences),
            'enterpriseRecommendations' => $recommendations->enterprises($profile->preferences),
        ]);
    }

    public function startTrip(StartTouristTripRequest $request): RedirectResponse
    {
        $profile = $request->user()->touristProfile()->firstOrFail();
        $profile->trips()->create([
            'travel_start_date' => $request->validated('travel_start_date'),
            'travel_end_date' => $request->validated('travel_end_date'),
            'companions' => $request->validated('companions', []),
        ]);

        return to_route('tourist.index')->with('success', 'New trip saved.');
    }

    public function downloadQr(Request $request): HttpResponse
    {
        $profile = $request->user()->touristProfile()->first();
        abort_unless($profile !== null, 403);
        abort_unless($profile->visit_code !== null && $profile->visit_code !== '', 404);

        return response($this->renderQrCard($profile->visit_code), 200, [
            'Content-Type' => 'image/png',
            'Content-Disposition' => 'attachment; filename="discover-nir-tourist-qr.png"',
        ]);
    }

    private function renderQrCard(string $code): string
    {
        $size = 512;
        $width = 640;
        $qr = imagecreatefromstring((new Writer(new GDLibRenderer($size)))->writeString($code));
        $card = imagecreatetruecolor($width, 704);
        $white = imagecolorallocate($card, 255, 255, 255);
        $teal = imagecolorallocate($card, 19, 78, 74);
        $accent = imagecolorallocate($card, 153, 246, 228);
        $title = 'NIR Tourist Registration';
        $titleWidth = max(1, imagefontwidth(5) * strlen($title));
        $titleHeight = max(1, imagefontheight(5));
        $label = imagecreatetruecolor($titleWidth, $titleHeight);
        $labelBackground = imagecolorallocate($label, 19, 78, 74);
        $labelText = imagecolorallocate($label, 255, 255, 255);
        if ($qr === false || $white === false || $teal === false || $accent === false || $labelBackground === false || $labelText === false) {
            throw new RuntimeException('The QR card could not be drawn.');
        }

        imagefill($card, 0, 0, $white);
        imagefilledrectangle($card, 0, 0, $width - 1, 147, $teal);
        imagefilledrectangle($card, 0, 144, $width - 1, 147, $accent);
        $brand = 'DISCOVER NIR';
        imagestring($card, 5, intdiv($width - imagefontwidth(5) * strlen($brand), 2), 34, $brand, $accent);

        imagefill($label, 0, 0, $labelBackground);
        imagestring($label, 5, 0, 0, $title, $labelText);
        imagecopyresampled($card, $label, intdiv($width - $titleWidth * 2, 2), 63, 0, 0,
            $titleWidth * 2, $titleHeight * 2, $titleWidth, $titleHeight);

        imagecopy($card, $qr, intdiv($width - $size, 2), 156, 0, 0, $size, $size);

        ob_start();
        imagepng($card);

        return ob_get_clean();
    }

    public function preferences(SaveTouristPreferencesRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['stay_nights'] = isset($data['stay_nights']) ? (int) $data['stay_nights'] : null;
        $data['categories'] = array_map('intval', $data['categories']);
        $data['province_id'] = isset($data['province_id']) ? (int) $data['province_id'] : null;
        $data['lgu_id'] = isset($data['lgu_id']) ? (int) $data['lgu_id'] : null;
        $request->user()->touristProfile()->firstOrFail()->update(['preferences' => $data]);

        return to_route('tourist.index')->with('success', 'Travel preferences saved.');
    }

    public function updateOrigin(UpdateTouristOriginRequest $request): RedirectResponse
    {
        $profile = $request->user()->touristProfile()->firstOrFail();
        DB::transaction(function () use ($profile, $request) {
            $locked = $profile->newQuery()->lockForUpdate()->findOrFail($profile->id);
            $locked->update([
                'origin' => $request->validated('origin'),
                'visit_code' => $locked->visit_code ?? Str::uuid()->toString(),
            ]);
        });

        return to_route('tourist.index')->with('success', 'Place of origin saved.');
    }
}
