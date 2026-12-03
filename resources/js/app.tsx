import { createInertiaApp } from '@inertiajs/react';
import { echo } from '@inertiajs/react/echo';
import { Passkeys } from '@laravel/passkeys';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import PortalLayout from '@/layouts/portal-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { realtimeEnabled, setupRealtime } from '@/lib/realtime';

setupRealtime();

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

Passkeys.configure({
    fetch: {
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
    },
});

void createInertiaApp({
    defaults: {
        visitOptions: (href, options) => {
            if (
                typeof window === 'undefined' ||
                !options.method ||
                options.method === 'get' ||
                options.method === 'query' ||
                new URL(href, window.location.href).origin !==
                    window.location.origin
            ) {
                return {};
            }

            return {
                headers: {
                    ...options.headers,
                    'X-Current-Page':
                        window.location.pathname + window.location.search,
                },
            };
        },
    },
    title: (title, page) => {
        if (
            page?.component === 'welcome' ||
            page?.component === 'tourism/destination'
        ) {
            return title || appName;
        }
        return title ? `${title} - ${appName}` : appName;
    },
    serverHead: (page) => {
        const display = page.props.display;
        const publicLogo =
            display && typeof display === 'object' && 'logo_url' in display
                ? display.logo_url
                : null;
        const logo = publicLogo ?? page.props.siteLogoUrl;
        return [
            typeof logo === 'string' &&
            /^\/(?:[\w.-]+\/)*site-logo\/[\da-f-]+\.png$/i.test(logo)
                ? `<link data-inertia="site-icon" rel="icon" href="${logo}" type="image/png">`
                : '<link data-inertia="site-icon" rel="icon" href="/favicon.svg" type="image/svg+xml">',
        ];
    },
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
            case name === 'tourism/destination':
            case name === 'tourism/explore':
            case name === 'tourism/map':
            case name === 'auth/register':
            case name === 'enterprise/account':
            case name === 'enterprise/login':
            case name.startsWith('tourist/'):
            case name.startsWith('errors/'):
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
            case name === 'workspace/index':
            case name === 'workspace/organization':
                return [AppLayout, SettingsLayout];
            default:
                return PortalLayout;
        }
    },
    strictMode: true,
    // Live props (Inertia::live) refresh over Reverb when it is configured.
    ...(realtimeEnabled ? { live: echo() } : {}),
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#f97316',
    },
});

// This will set light / dark mode on load...
initializeTheme();
