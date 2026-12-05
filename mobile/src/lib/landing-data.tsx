import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { apiBaseUrl, describeError, fetchLanding, type LandingPage } from '@/lib/api';

type LandingState = {
    landing: LandingPage | null;
    error: string | null;
    loading: boolean;
    refresh: () => void;
};

const LandingContext = createContext<LandingState | null>(null);

/** Loads the website's landing content once and shares it between the tabs. */
export function LandingProvider({ children }: PropsWithChildren) {
    const [landing, setLanding] = useState<LandingPage | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [request, setRequest] = useState(0);
    const [completed, setCompleted] = useState(-1);

    useEffect(() => {
        let active = true;
        fetchLanding().then((result) => {
            if (active) {
                setLanding(result);
                setError(null);
            }
        }).catch((reason: unknown) => {
            if (active) setError(describeError(reason));
        }).finally(() => {
            if (active) setCompleted(request);
        });
        return () => { active = false; };
    }, [request]);

    const refresh = useCallback(() => setRequest((value) => value + 1), []);

    return (
        <LandingContext.Provider value={{ landing, error, loading: completed !== request, refresh }}>
            {children}
        </LandingContext.Provider>
    );
}

export function useLanding() {
    const state = useContext(LandingContext);
    if (!state) throw new Error('LandingProvider is missing.');
    return state;
}

/** Opens the website's interactive map. Resolves to an error message when it cannot. */
export async function openInteractiveMap(landing: LandingPage | null): Promise<string | null> {
    if (!apiBaseUrl) return 'Set the Discover NIR server address to open the map.';

    try {
        await Linking.openURL(`${apiBaseUrl}${landing?.links.map ?? '/interactive-map'}`);
        return null;
    } catch {
        return 'Could not open the interactive map. Try again.';
    }
}
