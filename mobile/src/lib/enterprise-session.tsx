import * as SecureStore from 'expo-secure-store';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { apiBaseUrl } from '@/lib/api';
import { enterpriseRequest } from '@/lib/enterprise-api';
import { TouristApiError } from '@/lib/tourist-api';

type SecondFactor = { code?: string; recovery_code?: string };
type EnterpriseSession = {
    token: string | null;
    loading: boolean;
    signIn(email: string, password: string, secondFactor?: SecondFactor): Promise<void>;
    register(form: FormData): Promise<void>;
    signOut(): Promise<void>;
    expireSession(token: string): Promise<void>;
};

const key = 'discovernir.enterprise.token';
const EnterpriseContext = createContext<EnterpriseSession | null>(null);

async function revoke(token: string) {
    try {
        await enterpriseRequest('/logout', { method: 'DELETE', token });
    } catch (error) {
        if (!(error instanceof TouristApiError) || error.status !== 401) throw error;
    }
}

export function EnterpriseSessionProvider({ children }: PropsWithChildren) {
    const [token, setToken] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const current = useRef<string | null>(null);
    const pendingStorage = useRef(Promise.resolve());

    useEffect(() => {
        let mounted = true;
        async function restore() {
            try {
                const stored = Platform.OS === 'web' ? null : await SecureStore.getItemAsync(key);
                const saved = stored ? JSON.parse(stored) as { token?: string; server?: string } : null;
                if (mounted && saved && saved.server === apiBaseUrl && typeof saved.token === 'string') {
                    current.current = saved.token;
                    setToken(saved.token);
                }
            } catch {
                // The user can still sign in if device storage cannot be read.
            } finally {
                if (mounted) setLoading(false);
            }
        }
        void restore();
        return () => { mounted = false; };
    }, []);

    const saveToken = useCallback((next: string | null) => {
        if (Platform.OS === 'web') return Promise.resolve();
        const update = pendingStorage.current.then(() => next === null
            ? SecureStore.deleteItemAsync(key)
            : SecureStore.setItemAsync(key, JSON.stringify({ token: next, server: apiBaseUrl })));
        pendingStorage.current = update.catch(() => undefined);
        return update;
    }, []);

    const expireSession = useCallback(async (expired: string) => {
        if (current.current !== expired) return;
        current.current = null;
        setToken(null);
        await saveToken(null).catch(() => undefined);
    }, [saveToken]);

    async function accept(path: string, body: NonNullable<Parameters<typeof enterpriseRequest>[1]>['body']) {
        const { token: next } = await enterpriseRequest<{ token: string }>(path, { method: 'POST', body });
        try {
            await saveToken(next);
        } catch {
            void revoke(next).catch(() => undefined);
            throw new TouristApiError(0, 'Could not save your enterprise sign-in securely. Try again.');
        }
        current.current = next;
        setToken(next);
    }

    const value: EnterpriseSession = {
        token, loading, expireSession,
        signIn: (email, password, secondFactor) => accept('/login', { email, password, ...secondFactor }),
        register: (form) => accept('/register', form),
        signOut: async () => {
            const signedIn = current.current;
            if (!signedIn) return;
            await revoke(signedIn);
            await expireSession(signedIn);
        },
    };

    return <EnterpriseContext.Provider value={value}>{children}</EnterpriseContext.Provider>;
}

export function useEnterpriseSession() {
    const session = useContext(EnterpriseContext);
    if (!session) throw new Error('EnterpriseSessionProvider is missing.');
    return session;
}
