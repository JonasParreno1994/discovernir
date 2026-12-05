import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';

import { EnterpriseFeedback, EnterpriseScreen } from '@/components/enterprise-ui';
import {
    getTouristErrors, TouristButton, TouristError, type TouristFieldErrors, TouristForm, TouristInput, TouristSection,
} from '@/components/tourist-form';
import { Button } from '@/components/ui';
import type { EnterpriseWorkspaceChoice } from '@/lib/enterprise-api';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import { usePalette } from '@/lib/theme';
import { useEnterpriseResource } from '@/lib/use-enterprise-workspace';

type Challenge = 'code' | 'recovery_code';

function EnterpriseSignInDestination({ token }: { token: string }) {
    const { data, loading, error, refresh } = useEnterpriseResource<{ workspaces: EnterpriseWorkspaceChoice[] }>('/applications', token);

    if (data?.workspaces.length === 1) {
        return <Redirect href={{ pathname: '/enterprise/workspace', params: { organization: String(data.workspaces[0].id) } }} />;
    }
    if (data && !error) return <Redirect href="/enterprise" />;

    return <EnterpriseScreen>
        <EnterpriseFeedback busy={loading} error={error} />
        {error && <>
            <Button label="Try again" onPress={refresh} />
            <Button label="Open enterprise account" variant="secondary" onPress={() => router.replace('/enterprise')} />
        </>}
    </EnterpriseScreen>;
}

export default function EnterpriseLoginScreen() {
    const palette = usePalette();
    const { token, loading, signIn } = useEnterpriseSession();
    const { reset } = useLocalSearchParams<{ reset?: string }>();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [challenge, setChallenge] = useState<Challenge | null>(null);
    const [code, setCode] = useState('');
    const [errors, setErrors] = useState<TouristFieldErrors>({});
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const ready = !submitting && (challenge ? Boolean(code.trim()) : Boolean(email.trim() && password));

    async function submit() {
        if (!ready) return;
        setSubmitting(true);
        setMessage('');
        setErrors({});

        try {
            const secondFactor = challenge === 'recovery_code' ? { recovery_code: code.trim() }
                : challenge === 'code' ? { code: code.trim() } : undefined;
            await signIn(email.trim(), password, secondFactor);
        } catch (error) {
            const feedback = getTouristErrors(error);
            setErrors(feedback.errors);
            if (feedback.errors.code || feedback.errors.recovery_code) {
                setChallenge((current) => current ?? 'code');
                setCode('');
            } else {
                setChallenge(null);
                setPassword('');
                setMessage(feedback.message);
            }
        } finally {
            setSubmitting(false);
        }
    }

    function switchChallenge(next: Challenge | null) {
        setChallenge(next);
        setCode('');
        setErrors({});
        if (!next) setPassword('');
    }

    if (token) return <EnterpriseSignInDestination key={token} token={token} />;

    return (
        <TouristForm
            title={challenge ? 'Two-Factor Authentication' : 'Enterprise Sign In'}
            description={challenge === 'recovery_code' ? 'Enter an unused recovery code.'
                : challenge === 'code' ? 'Enter the code from your authenticator app.'
                    : 'Track your application or open your tourism enterprise workspace.'}
        >
            {loading ? <ActivityIndicator accessibilityLabel="Checking your session" color={palette.brand} /> : (
                <>
                    {reset === '1' && !challenge && (
                        <Text accessibilityLiveRegion="polite" style={{ color: palette.brand }}>Password reset. Sign in with your new password.</Text>
                    )}
                    <TouristError message={message} />
                    <TouristSection title={challenge ? 'Verification Code' : 'Account Details'}>
                        {challenge ? (
                            <TouristInput label={challenge === 'code' ? 'Authenticator Code' : 'Recovery Code'}
                                value={code} onChangeText={setCode} editable={!submitting} autoCapitalize="none"
                                autoComplete={challenge === 'code' ? 'one-time-code' : 'off'}
                                keyboardType={challenge === 'code' ? 'number-pad' : 'default'}
                                maxLength={challenge === 'code' ? 6 : 100} error={errors[challenge]?.[0]}
                                returnKeyType="go" onSubmitEditing={() => void submit()} />
                        ) : (
                            <>
                                <TouristInput label="Email Address" value={email} onChangeText={setEmail}
                                    editable={!submitting} keyboardType="email-address" autoCapitalize="none"
                                    autoComplete="username" error={errors.email?.[0]} maxLength={255} />
                                <TouristInput label="Password" value={password} onChangeText={setPassword}
                                    editable={!submitting} autoComplete="current-password" error={errors.password?.[0]}
                                    secureTextEntry returnKeyType="go" onSubmitEditing={() => void submit()} />
                            </>
                        )}
                        <TouristButton label={submitting ? 'Signing In…' : 'Sign In'} disabled={!ready} onPress={() => void submit()} />
                    </TouristSection>
                    {challenge ? (
                        <>
                            <TouristButton secondary disabled={submitting}
                                label={challenge === 'code' ? 'Use a Recovery Code' : 'Use an Authenticator Code'}
                                onPress={() => switchChallenge(challenge === 'code' ? 'recovery_code' : 'code')} />
                            <TouristButton secondary label="Back to Sign In" disabled={submitting} onPress={() => switchChallenge(null)} />
                        </>
                    ) : (
                        <>
                            <TouristButton secondary label="Forgot Your Password?" disabled={submitting} onPress={() => router.push('/enterprise/forgot-password')} />
                            <TouristButton secondary label="Register an Establishment" disabled={submitting} onPress={() => router.replace('/enterprise/register')} />
                        </>
                    )}
                </>
            )}
        </TouristForm>
    );
}
