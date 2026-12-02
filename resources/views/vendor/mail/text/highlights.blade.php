@props(['title' => null, 'items' => [], 'numbered' => false])
@if (filled($title))
{{ $title }}
@endif
@foreach ($items as $item)
{{ $numbered ? $loop->iteration.'.' : '-' }} {{ $item }}
@endforeach
