import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { getTouristAccount, TouristApiError, type TouristAccount } from '@/lib/tourist-api';
import { useTouristSession } from '@/lib/tourist-session';

/**
 * Loads the signed-in tourist's account whenever the screen gains focus or the app returns
 * to the foreground. Render the caller with `key={token}` so a new sign-in starts fresh.
 */
export function useTouristAccount(token: string) {
    const { expireSession, rememberUser } = useTouristSession();
    const [account, setAccount] = useState<TouristAccount | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const requestId = useRef(0);

    const refresh = useCallback(async () => {
        const id = ++requestId.current;
        setRefreshing(true);
        setError(null);

        try {
            const result = await getTouristAccount(token);
            if (id === requestId.current) {
                setAccount(result);
                rememberUser(token, result.user);
            }
        } catch (reason) {
            if (id !== requestId.current) return;
            if (reason instanceof TouristApiError && reason.status === 401) {
                await expireSession(token);
            } else {
                setError(reason instanceof Error ? reason.message : 'Could not load your account.');
            }
        } finally {
            if (id === requestId.current) setRefreshing(false);
        }
    }, [expireSession, rememberUser, token]);

    useFocusEffect(useCallback(() => {
        void refresh();
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') void refresh();
        });
        return () => {
            requestId.current++;
            subscription.remove();
        };
    }, [refresh]));

    return { account, error, refreshing, refresh };
}
