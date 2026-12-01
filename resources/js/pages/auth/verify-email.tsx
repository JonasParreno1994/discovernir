// Components
import { Form, Head, usePage } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { logout } from '@/routes';
import { send } from '@/routes/verification';
import { index as applications } from '@/routes/lgu-applications';
import { index as enterpriseApplications } from '@/routes/enterprise';
import { index as touristAccount } from '@/routes/tourist';

export default function VerifyEmail({
    status,
    portal,
}: {
    status?: string;
    portal?: string | null;
}) {
    const { auth, flash } = usePage().props;
    const accountLink =
        portal === 'tourist'
            ? { href: touristAccount(), label: 'My Tourist Account' }
            : portal === 'enterprise'
              ? {
                    href: enterpriseApplications(),
                    label: 'Enterprise Applications',
                }
              : portal === 'lgu'
                ? { href: applications(), label: 'LGU Application Status' }
                : null;

    return (
        <>
            <Head title="Email Verification" />
            {flash.success && (
                <p role="status" className="mb-4 text-center text-sm">
                    {flash.success}
                </p>
            )}
            <p className="mb-4 text-center text-sm">
                Account email: <strong>{auth.user.email}</strong>
            </p>

            {status === 'verification-link-sent' && (
                <div
                    role="status"
                    className="mb-4 text-center text-sm font-medium text-brand-700 dark:text-brand-300"
                >
                    A new verification link has been sent.
                </div>
            )}

            <Form {...send.form()} className="space-y-6 text-center">
                {({ processing }) => (
                    <>
                        <Button disabled={processing} variant="secondary">
                            {processing && <Spinner />}
                            Send Verification Email
                        </Button>

                        <TextLink
                            href={logout()}
                            className="mx-auto block text-sm"
                        >
                            Log Out
                        </TextLink>
                    </>
                )}
            </Form>
            {accountLink && (
                <TextLink
                    href={accountLink.href}
                    className="mt-4 block text-center text-sm"
                >
                    {accountLink.label}
                </TextLink>
            )}
        </>
    );
}

VerifyEmail.layout = {
    title: 'Email Verification',
    description:
        'Open the verification link in the same browser where you signed in. If you need a new link, send one below.',
};
