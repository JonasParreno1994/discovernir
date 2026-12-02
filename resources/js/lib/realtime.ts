import { configureEcho } from '@laravel/echo-react';

const env = import.meta.env;

/**
 * True when this build knows how to reach the Reverb WebSocket server. Without it,
 * pages keep working and fall back to polling where they need fresh data.
 */
export const realtimeEnabled = Boolean(env.VITE_REVERB_APP_KEY);

/**
 * Configures Laravel Echo for Reverb. Echo connects lazily, so only pages with
 * live data open a WebSocket. Private channels are authorized by
 * /broadcasting/auth with the session cookie (Laravel exempts it from CSRF).
 */
export function setupRealtime(): void {
    if (!realtimeEnabled) {
        return;
    }

    const scheme = env.VITE_REVERB_SCHEME || 'https';
    const port = Number(
        env.VITE_REVERB_PORT || (scheme === 'https' ? 443 : 80),
    );

    configureEcho({
        broadcaster: 'reverb',
        key: env.VITE_REVERB_APP_KEY,
        wsHost: env.VITE_REVERB_HOST || window.location.hostname,
        wsPort: port,
        wssPort: port,
        forceTLS: scheme === 'https',
        enabledTransports: ['ws', 'wss'],
    });
}
