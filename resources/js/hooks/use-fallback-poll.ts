import type { ReloadOptions } from '@inertiajs/core';
import { usePoll } from '@inertiajs/react';
import { echo } from '@laravel/echo-react';
import { useEffect, useSyncExternalStore } from 'react';
import { realtimeEnabled } from '@/lib/realtime';

const subscribe = (onChange: () => void) =>
    realtimeEnabled ? echo().connector.onConnectionChange(onChange) : () => {};
const connectionStatus = () =>
    realtimeEnabled ? echo().connector.connectionStatus() : 'disconnected';
const serverStatus = () => 'disconnected';

/** Whether live updates are arriving over the WebSocket right now. */
export function useRealtimeConnected(): boolean {
    return (
        useSyncExternalStore(subscribe, connectionStatus, serverStatus) ===
        'connected'
    );
}

/**
 * Polls only while live updates are unavailable: when Reverb is not configured
 * for this build, or while the connection is down. Live props refresh the page
 * when the connection returns.
 */
export function useFallbackPoll(
    interval: number,
    options: () => ReloadOptions,
): void {
    const connected = useRealtimeConnected();
    const { start, stop } = usePoll(interval, options, { autoStart: false });

    useEffect(() => {
        if (connected) {
            stop();
        } else {
            start();
        }
    }, [connected, start, stop]);
}
