<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: #ffffff;
            }

            html.dark {
                background-color: #0b1710;
            }
        </style>

        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        @if ($page['component'] === 'welcome' && isset($page['props']['display']))
            @php
                $display = $page['props']['display'];
                $shareImage = $display['social_image_url'] ?? $display['hero_urls'][0] ?? $display['logo_url'] ?? null;
            @endphp
            <meta property="og:type" content="website">
            <meta property="og:url" content="{{ url('/') }}">
            <meta property="og:site_name" content="{{ $display['content']['site_name'] }}">
            <meta property="og:title" content="{{ $display['content']['browser_title'] }}">
            <meta property="og:description" content="{{ $display['content']['hero_description'] }}">
            @if ($shareImage)
                <meta property="og:image" content="{{ url($shareImage) }}">
                <meta name="twitter:card" content="summary_large_image">
            @endif
        @endif

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            @php($logo = $page['props']['display']['logo_url'] ?? $page['props']['siteLogoUrl'] ?? null)
            <link data-inertia="site-icon" rel="icon" href="{{ $logo ?? '/favicon.svg' }}" type="{{ $logo ? 'image/png' : 'image/svg+xml' }}">
            <title>{{ $page['component'] === 'welcome' ? ($page['props']['display']['content']['browser_title'] ?? config('app.name')) : config('app.name', 'Laravel') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
