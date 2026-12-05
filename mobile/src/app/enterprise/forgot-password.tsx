import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { getTouristErrors, TouristButton, TouristForm, TouristInput } from '@/components/tourist-form';
import { enterpriseRequest } from '@/lib/enterprise-api';
import { usePalette } from '@/lib/theme';

export default function EnterpriseForgotPasswordScreen() {
    const palette = usePalette();
    const [email, setEmail] = useState('');
    const [sent, setSent] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    async function requestLink() {
        if (submitting || !email.trim()) return;
        setError('');
        setSubmitting(true);
        try {
            await enterpriseRequest<void>('/forgot-password', { method: 'POST', body: { email: email.trim() } });
            setSent(true);
        } catch (requestError) {
            const feedback = getTouristErrors(requestError);
            setError(feedback.errors.email?.[0] ?? feedback.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <TouristForm title="Reset Your Password" description="Request a password reset link for your enterprise account.">
            <TouristInput label="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address"
                autoCapitalize="none" autoComplete="email" error={error} maxLength={255} editable={!submitting} />
            <TouristButton label={submitting ? 'Sending Link…' : 'Send Reset Link'} onPress={() => void requestLink()} disabled={submitting || !email.trim()} />
            {sent && (
                <Text accessibilityLiveRegion="polite" style={{ color: palette.text }}>
                    If we found an enterprise account for that email address, we sent a reset link. Copy the link from your email and paste it on the next screen.
                </Text>
            )}
            <TouristButton label="I Have a Reset Link" onPress={() => router.push('/enterprise/reset-password')} secondary disabled={submitting} />
            <TouristButton label="Back to Sign In" onPress={() => router.dismissTo('/enterprise/login')} secondary disabled={submitting} />
        </TouristForm>
    );
}
