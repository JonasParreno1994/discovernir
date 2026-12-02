@props(['eyebrow' => null])
@if (filled($eyebrow))
<p class="eyebrow">{{ $eyebrow }}</p>
@endif
<h1>{!! trim($slot) !!}</h1>
