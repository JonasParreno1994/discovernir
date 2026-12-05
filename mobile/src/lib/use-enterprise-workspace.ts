import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { enterpriseRequest } from '@/lib/enterprise-api';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import { TouristApiError, type MobileRequestOptions } from '@/lib/tourist-api';

type Resource<T> = { key: string; data?: T; error?: string };

export function useEnterpriseResource<T>(path: string, token: string, workspace?: number, pollMs?: number) {
    const { expireSession } = useEnterpriseSession();
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState<Resource<T>>();
    const key = `${workspace ?? ''}:${path}:${revision}:${token}`;

    useFocusEffect(useCallback(() => {
        let active = true;
        let inFlight = false;
        async function load() {
            if (inFlight) return;
            inFlight = true;
            try {
                const data = await enterpriseRequest<T>(path, { token, workspace });
                if (active) setResult({ key, data });
            } catch (error) {
                if (!active) return;
                if (error instanceof TouristApiError && error.status === 401) {
                    void expireSession(token);
                } else {
                    setResult((current) => ({ key, data: current?.key === key ? current.data : undefined,
                        error: error instanceof Error ? error.message : 'Could not load the workspace.' }));
                }
            } finally {
                inFlight = false;
            }
        }
        void load();
        const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') void load(); });
        const timer = pollMs ? setInterval(() => { if (AppState.currentState === 'active') void load(); }, pollMs) : undefined;
        return () => { active = false; subscription.remove(); if (timer) clearInterval(timer); };
    }, [expireSession, key, path, pollMs, token, workspace]));

    return {
        data: result?.key === key ? result.data : undefined,
        error: result?.key === key ? result.error : undefined,
        loading: result?.key !== key,
        refresh: () => setRevision((value) => value + 1),
    };
}

export function useEnterpriseAction(token: string, workspace?: number) {
    const { expireSession } = useEnterpriseSession();
    const busy = useRef(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string>();
    const [success, setSuccess] = useState<string>();

    async function run(path: string, options: MobileRequestOptions, confirmation: string) {
        if (busy.current) return false;
        busy.current = true;
        setPending(true);
        setError(undefined);
        setSuccess(undefined);
        try {
            const response = await enterpriseRequest<{ message?: string } | undefined>(path, { ...options, token, workspace });
            setSuccess(response?.message ?? confirmation);
            return true;
        } catch (reason) {
            if (reason instanceof TouristApiError && reason.status === 401) await expireSession(token);
            const fields = reason instanceof TouristApiError ? Object.values(reason.errors).flat() : [];
            setError(fields.length ? [...new Set(fields)].join('\n') : reason instanceof Error ? reason.message : 'Could not save the change.');
            return false;
        } finally {
            busy.current = false;
            setPending(false);
        }
    }

    return { run, pending, error, success };
}
