@props(['url'])
@php
    $brand = app(App\Services\EmailBranding::class);
    [$logoWidth, $logoHeight] = $brand->logoSize();
@endphp
<tr>
<td class="header">
<table cellpadding="0" cellspacing="0" role="presentation">
<tr>
<td class="{{ $brand->hasCustomLogo() ? 'brand-mark-cell brand-mark-custom' : 'brand-mark-cell' }}" valign="middle">
<a href="{{ $url }}" target="_blank" rel="noopener"><img src="cid:{{ App\Services\EmailBranding::LOGO_CID }}" class="brand-mark" width="{{ $logoWidth }}" height="{{ $logoHeight }}" alt="{{ $brand->name() }}"></a>
</td>
<td class="brand-text" valign="middle">
<a href="{{ $url }}" class="brand-name" target="_blank" rel="noopener">{{ $brand->name() }}</a>
<p class="brand-region">{{ $brand->region() }}</p>
</td>
</tr>
</table>
</td>
</tr>
<tr>
<td class="header-accent" height="4">&nbsp;</td>
</tr>
