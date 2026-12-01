import { Head, usePage } from '@inertiajs/react';
import PasskeyVerify from '@/components/passkey-verify';
import TourismLoginForm from '@/components/tourism-login-form';
import { store } from '@/routes/super-admin/login';
import { login, options } from '@/routes/super-admin/passkey';

export default function Login() {
    const { flash } = usePage().props;

    return (
        <>
            <Head title="NIR and Provincial Tourism Sign In">
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            {flash.success && (
                <p
                    role="status"
                    className="rounded-lg border bg-accent p-3 text-sm"
                >
                    {flash.success}
                </p>
            )}
            <PasskeyVerify routes={{ options: options(), submit: login() }} />
            <TourismLoginForm action={store()} />
        </>
    );
}

Login.layout = {
    title: 'Government Tourism Sign In',
    description: 'Sign in with your NIR or Provincial Tourism account.',
};
