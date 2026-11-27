import type { UrlMethodPair } from '@inertiajs/core';
import { Form } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { request } from '@/routes/password';

export default function TourismLoginForm({
    action,
}: {
    action: UrlMethodPair;
}) {
    return (
        <Form
            action={action}
            errorBag="signIn"
            resetOnError={['password']}
            className="grid gap-4"
        >
            {({ processing, errors }) => (
                <>
                    <div className="grid gap-2">
                        <Label htmlFor="sign-in-email">Email account</Label>
                        <Input
                            id="sign-in-email"
                            name="email"
                            type="email"
                            autoComplete="username"
                            required
                            aria-invalid={!!errors.email}
                        />
                        <InputError message={errors.email} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="sign-in-password">Password</Label>
                        <PasswordInput
                            id="sign-in-password"
                            name="password"
                            autoComplete="current-password"
                            required
                            aria-invalid={!!errors.password}
                        />
                        <InputError message={errors.password} />
                    </div>
                    <Button
                        type="submit"
                        disabled={processing}
                        data-test="login-button"
                    >
                        {processing ? 'Signing in…' : 'Sign in'}
                    </Button>
                    <TextLink
                        href={request()}
                        className="justify-self-start text-sm"
                    >
                        Forgot your password?
                    </TextLink>
                </>
            )}
        </Form>
    );
}
