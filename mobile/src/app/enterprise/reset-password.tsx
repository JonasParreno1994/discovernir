import { router } from 'expo-router';
import { useState } from 'react';

import { getTouristErrors, TouristButton, TouristError, type TouristFieldErrors, TouristForm, TouristInput, TouristSection } from '@/components/tourist-form';
import { enterpriseRequest } from '@/lib/enterprise-api';

function readResetLink(link: string) {
    try {
        const url = new URL(link.trim());
        const token = url.pathname.match(/\/reset-password\/([^/]+)$/)?.[1];
        const email = url.searchParams.get('email');
        return (url.protocol === 'https:' || url.protocol === 'http:') && token && email
            ? { token: decodeURIComponent(token), email } : null;
    } catch {
        return null;
    }
}

export default function EnterpriseResetPasswordScreen() {
    const [link, setLink] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [linkError, setLinkError] = useState('');
    const [message, setMessage] = useState('');
    const [errors, setErrors] = useState<TouristFieldErrors>({});
    const [submitting, setSubmitting] = useState(false);
    const ready = !submitting && Boolean(link.trim() && password && passwordConfirmation);

    async function submit() {
        if (!ready) return;
        const credentials = readResetLink(link);
        if (!credentials) {
            setLinkError('Paste the full password reset link from your email.');
            return;
        }

        setSubmitting(true);
        setLinkError('');
        setMessage('');
        setErrors({});
        try {
            await enterpriseRequest<void>('/reset-password', {
                method: 'POST', body: { ...credentials, password, password_confirmation: passwordConfirmation },
            });
            router.dismissTo({ pathname: '/enterprise/login', params: { reset: '1' } });
        } catch (error) {
            const feedback = getTouristErrors(error);
            setErrors(feedback.errors);
            setMessage(feedback.message);
            setPassword('');
            setPasswordConfirmation('');
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <TouristForm title="Choose a New Password" description="Paste the full reset link from your email.">
            <TouristError message={message} />
            <TouristSection title="Password Reset">
                <TouristInput label="Password Reset Link" value={link} onChangeText={setLink} autoCapitalize="none" autoComplete="off"
                    keyboardType="url" editable={!submitting} error={linkError || errors.token?.[0] || errors.email?.[0]} secureTextEntry />
                <TouristInput label="New Password" value={password} onChangeText={setPassword} autoComplete="new-password"
                    error={errors.password?.[0]} editable={!submitting} secureTextEntry />
                <TouristInput label="Confirm New Password" value={passwordConfirmation} onChangeText={setPasswordConfirmation}
                    autoComplete="new-password" error={errors.password_confirmation?.[0]} editable={!submitting} secureTextEntry />
                <TouristButton label={submitting ? 'Resetting Password…' : 'Reset Password'} onPress={() => void submit()} disabled={!ready} />
            </TouristSection>
            <TouristButton label="Request a New Link" onPress={() => router.dismissTo('/enterprise/forgot-password')} secondary disabled={submitting} />
        </TouristForm>
    );
}
