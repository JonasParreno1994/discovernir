@props(['eyebrow' => null])
@if (filled($eyebrow))
{{ mb_strtoupper($eyebrow) }}
@endif
# {!! trim($slot) !!}
