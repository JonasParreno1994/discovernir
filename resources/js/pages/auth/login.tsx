import { Head } from '@inertiajs/react';
import PasskeyVerify from '@/components/passkey-verify';
import TourismLoginForm from '@/components/tourism-login-form';
import { store } from '@/routes/super-admin/login';
import { login, options } from '@/routes/super-admin/passkey';

export default function Login() {
    return (
        <>
            <Head title="NIR Tourism Super Admin">
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            <PasskeyVerify routes={{ options: options(), submit: login() }} />
            <TourismLoginForm action={store()} />
        </>
    );
}

Login.layout = {
    title: 'NIR Tourism Super Admin',
    description: 'Sign in to review LGU Tourism applications.',
};
