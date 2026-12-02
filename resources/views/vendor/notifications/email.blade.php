{{--
    Shared layout for every notification email. Optional view data, passed with
    MailMessage::markdown('notifications::email', [...]):
    - eyebrow: short label above the heading
    - preheader: inbox preview text (defaults to the first intro line)
    - highlights: ['title' => ..., 'items' => [...], 'numbered' => bool]
--}}
<x-mail::message :preheader="$preheader ?? str_replace(['**', '__'], '', strip_tags((string) ($introLines[0] ?? '')))">
<x-mail::heading :eyebrow="$eyebrow ?? null">
{{ $greeting ?: ($level === 'error' ? __('Whoops!') : __('Hello!')) }}
</x-mail::heading>

{{-- Intro Lines --}}
@foreach ($introLines as $line)
{{ $line }}

@endforeach
{{-- Highlights --}}
@if (! empty($highlights['items']))
<x-mail::highlights :title="$highlights['title'] ?? null" :items="$highlights['items']" :numbered="$highlights['numbered'] ?? false" />

@endif
{{-- Action Button --}}
@isset($actionText)
<x-mail::button :url="$actionUrl" :color="match ($level) { 'success', 'error' => $level, default => 'primary' }">
{{ $actionText }}
</x-mail::button>

@endisset
{{-- Outro Lines --}}
@foreach ($outroLines as $line)
{{ $line }}

@endforeach
{{-- Salutation --}}
@if (! empty($salutation))
{{ $salutation }}
@else
<p class="signoff">{{ __('Thank you,') }}<br>
<strong>{{ __('The :name team', ['name' => app(App\Services\EmailBranding::class)->name()]) }}</strong></p>
@endif

{{-- Subcopy --}}
@isset($actionText)
<x-slot:subcopy>
{{ __('Button not working? Copy and paste this link into your browser:') }}

[{{ $displayableActionUrl }}]({{ $actionUrl }})
</x-slot:subcopy>
@endisset
</x-mail::message>
