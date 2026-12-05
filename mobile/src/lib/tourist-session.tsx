import * as SecureStore from 'expo-secure-store';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { apiBaseUrl } from '@/lib/api';
import { TouristApiError, type TouristCredentials, touristRequest, type TouristUser } from '@/lib/tourist-api';

type SecondFactor = { code?: string; recovery_code?: string };
type TouristSession = {
    token: string | null;
    /** The signed-in tourist, when known. Used for the profile avatar and greetings. */
    user: TouristUser | null;
    loading: boolean;
    signIn: (email: string, password: string, secondFactor?: SecondFactor) => Promise<void>;
    register: (form: FormData) => Promise<void>;
    signOut: () => Promise<void>;
    expireSession: (token: string) => Promise<void>;
    rememberUser: (token: string, user: TouristUser) => void;
};
type StoredSession = { token: string; server: string | null; user?: TouristUser };

const sessionKey = 'discovernir.tourist.token';
const SessionContext = createContext<TouristSession | null>(null);

async function revokeToken(token: string) {
    try {
        await touristRequest<void>('/logout', { method: 'DELETE', token });
    } catch (error) {
        if (!(error instanceof TouristApiError) || error.status !== 401) throw error;
    }
}

function sameUser(a: TouristUser | null, b: TouristUser) {
    return a?.id === b.id && a.name === b.name && a.email === b.email && a.email_verified === b.email_verified
        && a.requiresTravelPreferences === b.requiresTravelPreferences;
}

export function TouristSessionProvider({ children }: PropsWithChildren) {
    const [token, setToken] = useState<string | null>(null);
    const [user, setUser] = useState<TouristUser | null>(null);
    const [loading, setLoading] = useState(true);
    const currentToken = useRef<string | null>(null);
    const currentUser = useRef<TouristUser | null>(null);
    const storageQueue = useRef<Promise<void>>(Promise.resolve());

    useEffect(() => {
        let mounted = true;
        async function restore() {
            try {
                const stored = Platform.OS === 'web' ? null : await SecureStore.getItemAsync(sessionKey);
                const saved = stored ? JSON.parse(stored) as StoredSession : null;
                if (mounted && saved?.server === apiBaseUrl) {
                    currentToken.current = saved.token;
                    currentUser.current = saved.user ?? null;
                    setToken(saved.token);
                    setUser(saved.user ?? null);
                }
            } catch {
                // A device without accessible key storage starts signed out.
            } finally {
                if (mounted) setLoading(false);
            }
        }
        void restore();
        return () => { mounted = false; };
    }, []);

    const storeSession = useCallback((next: { token: string; user: TouristUser | null } | null) => {
        if (Platform.OS === 'web') return Promise.resolve();

        const saved: StoredSession | null = next && {
            token: next.token, server: apiBaseUrl, ...(next.user ? { user: next.user } : {}),
        };
        const update = storageQueue.current.then(() => saved === null
            ? SecureStore.deleteItemAsync(sessionKey)
            : SecureStore.setItemAsync(sessionKey, JSON.stringify(saved)));
        storageQueue.current = update.catch(() => undefined);
        return update;
    }, []);

    async function acceptCredentials({ token: next, user: signedIn }: TouristCredentials) {
        try {
            await storeSession({ token: next, user: signedIn });
        } catch {
            void revokeToken(next).catch(() => undefined);
            throw new TouristApiError(0, 'Could not save your sign-in securely on this device. Try again.');
        }
        currentToken.current = next;
        currentUser.current = signedIn;
        setToken(next);
        setUser(signedIn);
    }

    const expireSession = useCallback(async (expired: string) => {
        if (currentToken.current !== expired) return;

        currentToken.current = null;
        currentUser.current = null;
        setToken(null);
        setUser(null);
        // The API already rejected the token if local deletion fails.
        await storeSession(null).catch(() => undefined);
    }, [storeSession]);

    const rememberUser = useCallback((owner: string, latest: TouristUser) => {
        if (currentToken.current !== owner || sameUser(currentUser.current, latest)) return;

        currentUser.current = latest;
        setUser(latest);
        void storeSession({ token: owner, user: latest }).catch(() => undefined);
    }, [storeSession]);

    async function signOut() {
        const signedInToken = currentToken.current;
        if (!signedInToken) return;

        await revokeToken(signedInToken);
        await expireSession(signedInToken);
    }

    const value: TouristSession = {
        token,
        user,
        loading,
        signIn: async (email, password, secondFactor) => acceptCredentials(await touristRequest<TouristCredentials>(
            '/login', { method: 'POST', body: { email, password, ...secondFactor } },
        )),
        register: async (form) => acceptCredentials(await touristRequest<TouristCredentials>(
            '/register', { method: 'POST', body: form },
        )),
        signOut,
        expireSession,
        rememberUser,
    };

    return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useTouristSession() {
    const session = useContext(SessionContext);
    if (!session) throw new Error('TouristSessionProvider is missing.');
    return session;
}
