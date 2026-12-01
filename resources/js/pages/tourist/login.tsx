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
                <h1 className="mb-5 font-heading text-3xl font-bold tracking-tight text-brand-950">
                    Tourist Sign In
                </h1>
                <div className="rounded-2xl border border-border bg-white p-6 shadow-lift sm:p-9">
                    <TourismLoginForm
                        action={store()}
                        submitClassName="min-h-11 bg-highlight text-highlight-foreground hover:bg-highlight-hover"
                    />
                </div>
            </section>
        </PublicLayout>
    );
}
