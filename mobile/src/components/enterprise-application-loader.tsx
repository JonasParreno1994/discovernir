import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { EnterpriseApplicationForm, type EnterpriseApplicationOptions } from '@/components/enterprise-application-form';
import { getTouristErrors, TouristButton, TouristError, TouristForm } from '@/components/tourist-form';
import { enterpriseRequest } from '@/lib/enterprise-api';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import { usePalette } from '@/lib/theme';
import { TouristApiError } from '@/lib/tourist-api';

export function EnterpriseApplicationLoader({ optionsPath, mode, token, onSubmit, onCancel }: {
    optionsPath: string;
    mode: 'register' | 'apply' | 'resubmit';
    token?: string;
    onSubmit: (form: FormData) => Promise<void>;
    onCancel: () => void;
}) {
    const palette = usePalette();
    const { expireSession } = useEnterpriseSession();
    const [options, setOptions] = useState<EnterpriseApplicationOptions>();
    const [message, setMessage] = useState('');
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        void enterpriseRequest<EnterpriseApplicationOptions>(optionsPath, { token })
            .then((response) => { if (active) setOptions(response); })
            .catch((error: unknown) => {
                if (!active) return;
                if (token && error instanceof TouristApiError && error.status === 401) void expireSession(token);
                setMessage(getTouristErrors(error).message);
            });
        return () => { active = false; };
    }, [attempt, expireSession, optionsPath, token]);

    async function submit(form: FormData) {
        try {
            await onSubmit(form);
        } catch (error) {
            if (token && error instanceof TouristApiError && error.status === 401) void expireSession(token);
            throw error;
        }
    }

    if (options) return <EnterpriseApplicationForm mode={mode} options={options} onSubmit={submit} onCancel={onCancel} />;

    return (
        <TouristForm title={mode === 'resubmit' ? 'Correct Application' : 'Register a Tourism Enterprise'}>
            {message ? (
                <>
                    <TouristError message={message} />
                    <TouristButton label="Try Again" onPress={() => { setMessage(''); setAttempt((count) => count + 1); }} />
                </>
            ) : <ActivityIndicator accessibilityLabel="Loading application form" color={palette.brand} />}
            <TouristButton label={mode === 'register' ? 'Already Have an Account? Sign In' : 'Back'} secondary onPress={onCancel} />
        </TouristForm>
    );
}
