import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';

import { getTouristErrors, TouristButton, TouristError, type TouristFieldErrors, TouristForm, TouristInput, TouristSection } from '@/components/tourist-form';
import { leaveAuthScreens } from '@/lib/auth-navigation';
import { usePalette } from '@/lib/theme';
import { useTouristSession } from '@/lib/tourist-session';

export default function TouristLoginScreen() {
    const palette = usePalette();
    const navigation = useNavigation();
    const { token, user, loading, signIn } = useTouristSession();
    const { reset } = useLocalSearchParams<{ reset?: string }>();

    // Once signed in, go back to where the visitor came from, such as a listing they wanted to reserve.
    useEffect(() => {
        if (!token) return;
        if (user?.requiresTravelPreferences) router.dismissTo('/tourist');
        else leaveAuthScreens(navigation.getState()?.routes ?? []);
    }, [navigation, token, user?.requiresTravelPreferences]);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [challenge, setChallenge] = useState<'code' | 'recovery_code' | null>(null);
    const [code, setCode] = useState('');
    const [errors, setErrors] = useState<TouristFieldErrors>({});
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);

    async function submit() {
        setSubmitting(true);
        setMessage('');
        setErrors({});

        try {
            const factor = challenge === 'recovery_code' ? { recovery_code: code.trim() }
                : challenge === 'code' ? { code: code.trim() } : undefined;
            await signIn(email.trim(), password, factor);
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

    function changeChallenge(next: typeof challenge) {
        setChallenge(next);
        setCode('');
        setErrors({});
        setMessage('');
        if (next === null) setPassword('');
    }

    if (token) return null;

    return (
        <TouristForm
            title={challenge ? 'Two-Factor Authentication' : 'Tourist Sign In'}
            description={challenge === 'recovery_code' ? 'Enter a recovery code for your account.'
                : challenge === 'code' ? 'Enter the code from your authenticator app.' : undefined}
        >
            {loading ? <ActivityIndicator accessibilityLabel="Checking your account" color={palette.brand} /> : (
                <>
                    {reset === '1' && !challenge && (
                        <Text accessibilityLiveRegion="polite" style={{ color: palette.brand }}>Password reset. Sign in with your new password.</Text>
                    )}
                    <TouristError message={message} />
                    <TouristSection title={challenge ? 'Verification Code' : 'Account Details'}>
                        {challenge ? (
                            <TouristInput
                                label={challenge === 'code' ? 'Authenticator Code' : 'Recovery Code'}
                                value={code}
                                onChangeText={setCode}
                                autoCapitalize="none"
                                autoComplete={challenge === 'code' ? 'one-time-code' : 'off'}
                                keyboardType={challenge === 'code' ? 'number-pad' : 'default'}
                                error={errors[challenge]?.[0]}
                                maxLength={challenge === 'code' ? 6 : 100}
                                returnKeyType="go"
                                onSubmitEditing={() => { if (!submitting && code.trim()) void submit(); }}
                            />
                        ) : (
                            <>
                                <TouristInput label="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="username" error={errors.email?.[0]} maxLength={255} />
                                <TouristInput label="Password" value={password} onChangeText={setPassword} autoComplete="current-password" error={errors.password?.[0]} secureTextEntry returnKeyType="go" onSubmitEditing={() => { if (!submitting && email.trim() && password) void submit(); }} />
                            </>
                        )}
                        <TouristButton
                            label={submitting ? 'Signing In…' : 'Sign In'}
                            disabled={submitting || (challenge ? !code.trim() : !email.trim() || !password)}
                            onPress={() => { void submit(); }}
                        />
                    </TouristSection>
                    {challenge ? (
                        <>
                            <TouristButton
                                label={challenge === 'code' ? 'Use a Recovery Code' : 'Use an Authenticator Code'}
                                onPress={() => changeChallenge(challenge === 'code' ? 'recovery_code' : 'code')}
                                secondary
                                disabled={submitting}
                            />
                            <TouristButton label="Back to Sign In" onPress={() => changeChallenge(null)} secondary disabled={submitting} />
                        </>
                    ) : (
                        <>
                            <TouristButton label="Forgot Your Password?" onPress={() => router.push('/tourist/forgot-password')} secondary disabled={submitting} />
                            <TouristButton label="Create a Tourist Account" onPress={() => router.replace('/tourist/register')} secondary disabled={submitting} />
                        </>
                    )}
                </>
            )}
        </TouristForm>
    );
}
