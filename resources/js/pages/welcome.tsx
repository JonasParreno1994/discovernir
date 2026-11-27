import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PublicLayout from '@/layouts/public-layout';
import { dashboard, register } from '@/routes';

export default function Welcome() {
    const { auth } = usePage().props;

    return (
        <PublicLayout>
            <Head title="Discover NIR Tourism" />
            <section
                className="grid items-center gap-10 py-14 lg:grid-cols-[1.2fr_1fr] lg:gap-16 lg:py-24"
                aria-labelledby="hero-title"
            >
                <div>
                    <h1
                        id="hero-title"
                        className="text-5xl font-semibold tracking-tight sm:text-6xl"
                    >
                        Discover NIR Tourism
                    </h1>
                    <p className="mt-6 max-w-lg text-lg leading-8 text-stone-600">
                        Register your LGU Tourism office to manage local tourism
                        spots in the Negros Island Region.
                    </p>
                    <Button
                        asChild
                        className="mt-8 min-h-12 rounded-full bg-teal-900 px-6 text-white hover:bg-teal-800"
                    >
                        <Link href={auth.user ? dashboard() : register()}>
                            {auth.user
                                ? 'Open dashboard'
                                : 'Register your LGU Tourism office'}
                            <ArrowRight aria-hidden="true" className="size-4" />
                        </Link>
                    </Button>
                </div>
                <div className="rounded-[2rem] bg-teal-950 p-8 text-white sm:p-10">
                    <h2 className="font-serif text-3xl">
                        Negros Island Region
                    </h2>
                    <ul className="mt-6 space-y-4 border-t border-white/20 pt-6">
                        {[
                            'Negros Occidental',
                            'Negros Oriental',
                            'Siquijor',
                        ].map((province) => (
                            <li
                                key={province}
                                className="flex items-center gap-3"
                            >
                                <MapPin
                                    className="size-4 text-lime-200"
                                    aria-hidden="true"
                                />
                                {province}
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
            <section
                className="border-t border-stone-200 py-10 sm:py-14"
                aria-labelledby="registration-title"
            >
                <h2
                    id="registration-title"
                    className="text-2xl font-semibold tracking-tight"
                >
                    How LGU registration works
                </h2>
                <ol className="mt-6 grid gap-6 text-stone-600 md:grid-cols-3">
                    <li>
                        <strong className="block text-stone-900">Apply</strong>{' '}
                        Select your LGU and upload the authorized tourism
                        personnel’s ID.
                    </li>
                    <li>
                        <strong className="block text-stone-900">
                            Wait for approval
                        </strong>{' '}
                        NIR Tourism reviews your application.
                    </li>
                    <li>
                        <strong className="block text-stone-900">
                            Sign in
                        </strong>{' '}
                        Use your approved account to manage your LGU’s tourism
                        spots.
                    </li>
                </ol>
            </section>
        </PublicLayout>
    );
}
