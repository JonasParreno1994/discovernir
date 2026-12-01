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
    submitClassName,
}: {
    action: UrlMethodPair;
    submitClassName?: string;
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
                        <Label htmlFor="sign-in-email">Email Account</Label>
                        <Input
                            id="sign-in-email"
                            className="min-h-11"
                            name="email"
                            type="email"
                            autoComplete="username"
                            required
                            aria-invalid={!!errors.email}
                            aria-describedby={
                                errors.email ? 'sign-in-email-error' : undefined
                            }
                        />
                        <InputError
                            id="sign-in-email-error"
                            message={errors.email}
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="sign-in-password">Password</Label>
                        <PasswordInput
                            id="sign-in-password"
                            className="min-h-11"
                            name="password"
                            autoComplete="current-password"
                            required
                            aria-invalid={!!errors.password}
                            aria-describedby={
                                errors.password
                                    ? 'sign-in-password-error'
                                    : undefined
                            }
                        />
                        <InputError
                            id="sign-in-password-error"
                            message={errors.password}
                        />
                    </div>
                    <Button
                        type="submit"
                        size="lg"
                        className={submitClassName}
                        disabled={processing}
                        data-test="login-button"
                    >
                        {processing ? 'Signing In…' : 'Sign In'}
                    </Button>
                    <TextLink
                        href={request()}
                        className="justify-self-start text-sm"
                    >
                        Forgot Your Password?
                    </TextLink>
                </>
            )}
        </Form>
    );
}
