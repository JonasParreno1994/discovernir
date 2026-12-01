import { Form, Head } from '@inertiajs/react';
import { ErrorList, Field } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { provincialActivate } from '@/routes/invitations';

export default function ProvincialInvitation({
    organizationName,
    email,
    existingAccount,
    passwordRules,
    token,
}: {
    organizationName: string;
    email: string;
    existingAccount: boolean;
    passwordRules: string;
    token: string;
}) {
    return (
        <>
            <Head title="Accept Provincial Tourism Invitation">
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            <p className="text-sm text-muted-foreground">
                Accept your invitation to {organizationName}. NIR Tourism will
                approve your membership before you can sign in.
            </p>
            <Form
                action={provincialActivate(token)}
                className="grid gap-4"
                resetOnError={['password', 'password_confirmation']}
            >
                {({ processing, errors }) => (
                    <>
                        <Field
                            id="invited-email"
                            label="Invited Email"
                            type="email"
                            autoComplete="username"
                            value={email}
                            readOnly
                        />
                        {!existingAccount && (
                            <Field
                                id="name"
                                name="name"
                                label="Full Name"
                                autoComplete="name"
                                required
                                maxLength={255}
                                error={errors.name}
                            />
                        )}
                        <Field
                            id="password"
                            name="password"
                            type="password"
                            label={
                                existingAccount
                                    ? 'Current Password'
                                    : 'Create Password'
                            }
                            autoComplete={
                                existingAccount
                                    ? 'current-password'
                                    : 'new-password'
                            }
                            passwordrules={
                                existingAccount ? undefined : passwordRules
                            }
                            required
                            error={errors.password}
                        />
                        {!existingAccount && (
                            <Field
                                id="password_confirmation"
                                name="password_confirmation"
                                label="Confirm Password"
                                type="password"
                                autoComplete="new-password"
                                required
                            />
                        )}
                        {errors.invitation && (
                            <ErrorList
                                errors={{ invitation: errors.invitation }}
                            />
                        )}
                        <Button type="submit" disabled={processing}>
                            Accept Invitation
                        </Button>
                    </>
                )}
            </Form>
        </>
    );
}

ProvincialInvitation.layout = { title: 'Provincial Tourism Invitation' };
