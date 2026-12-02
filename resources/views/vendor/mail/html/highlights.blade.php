@props(['title' => null, 'items' => [], 'numbered' => false])
<table class="highlights" width="100%" cellpadding="0" cellspacing="0" role="presentation">
<tr>
<td class="highlights-content">
@if (filled($title))
<p class="highlights-title">{{ $title }}</p>
@endif
<table width="100%" cellpadding="0" cellspacing="0" role="presentation">
@foreach ($items as $item)
<tr>
<td class="highlight-icon" width="34" valign="top"><span class="highlight-marker">{!! $numbered ? $loop->iteration : '&#10003;' !!}</span></td>
<td class="highlight-text" valign="top">{{ $item }}</td>
</tr>
@endforeach
</table>
</td>
</tr>
</table>
