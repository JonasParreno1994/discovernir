import { Head } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import TourismLoginForm from '@/components/tourism-login-form';
import PublicLayout from '@/layouts/public-layout';
import { register } from '@/routes/tourist';
import { store } from '@/routes/tourist/login';

export default function TouristLogin() {
    return (
        <PublicLayout
            navigation={
                <TextLink href={register()}>Tourist Registration</TextLink>
            }
        >
            <Head title="Tourist Sign In" />

            <section className="mx-auto max-w-md py-10 sm:py-14">
                <h1 className="mb-5 font-serif text-3xl text-teal-950">
                    Tourist Sign In
                </h1>
                <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-8">
                    <TourismLoginForm action={store()} />
                </div>
            </section>
        </PublicLayout>
    );
}
