import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarCheck,
    Compass,
    QrCode,
    Sparkles,
} from 'lucide-react';
import TouristRegistrationDialog from '@/components/tourist-registration-dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { index as touristAccount, login } from '@/routes/tourist';

const features = [
    {
        icon: QrCode,
        title: 'Check in with one QR code',
        text: 'Show your travel pass when you arrive and the enterprise records your visit.',
    },
    {
        icon: Sparkles,
        title: 'Get suggestions that fit you',
        text: 'Save your interests and budget to see matching attractions and enterprises.',
    },
    {
        icon: CalendarCheck,
        title: 'Request reservations',
        text: 'Ask tourism enterprises for a room or service and follow the request in your account.',
    },
];

export default function TravelPass({
    siteName,
    signedIn,
}: {
    siteName: string;
    signedIn: boolean;
}) {
    return (
        <section
            id="travel-pass"
            aria-labelledby="travel-pass-heading"
            className="mx-auto grid max-w-7xl items-center gap-x-16 gap-y-12 px-6 pt-16 sm:pt-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
        >
            <div>
                <h2
                    id="travel-pass-heading"
                    className="font-heading text-4xl font-bold tracking-tight text-brand-950 sm:text-5xl"
                >
                    Carry your trip in one travel pass
                </h2>
                <ul className="mt-8 grid gap-6">
                    {features.map(({ icon: Icon, title, text }) => (
                        <li key={title} className="flex items-start gap-4">
                            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-100 text-brand-700">
                                <Icon aria-hidden="true" className="size-6" />
                            </span>
                            <div>
                                <h3 className="text-lg font-semibold text-brand-950">
                                    {title}
                                </h3>
                                <p className="mt-1 max-w-prose leading-relaxed text-stone-700">
                                    {text}
                                </p>
                            </div>
                        </li>
                    ))}
                </ul>
                <div className="mt-9 flex flex-wrap items-center gap-3">
                    {signedIn ? (
                        <Button asChild variant="highlight" size="lg">
                            <Link href={touristAccount()}>
                                My Tourist Account{' '}
                                <ArrowRight aria-hidden="true" />
                            </Link>
                        </Button>
                    ) : (
                        <>
                            <TouristRegistrationDialog
                                label="Create a Tourist Account"
                                className={buttonVariants({
                                    variant: 'highlight',
                                    size: 'lg',
                                })}
                            />
                            <Button asChild variant="outline" size="lg">
                                <Link href={login()}>Tourist Sign In</Link>
                            </Button>
                        </>
                    )}
                </div>
            </div>

            <div
                aria-hidden="true"
                className="relative isolate mx-auto w-full max-w-sm"
            >
                <div className="absolute -inset-x-3 inset-y-10 -z-10 rounded-[3rem] bg-sun-100 sm:-inset-x-6" />
                <div className="overflow-hidden rounded-[2rem] bg-white shadow-lift">
                    <div className="flex items-center gap-3 bg-brand-800 px-7 py-6 text-white">
                        <Compass
                            className="size-7 text-sun-400"
                            strokeWidth={1.75}
                        />
                        <span className="min-w-0 truncate font-heading text-xl font-bold tracking-tight">
                            {siteName}
                        </span>
                    </div>
                    <div className="px-7 pt-7">
                        <p className="text-sm text-stone-600">Tourist</p>
                        <p className="font-heading text-2xl font-bold tracking-tight text-brand-950">
                            Travel Pass
                        </p>
                    </div>
                    <div className="relative mt-6 border-t-2 border-dashed border-brand-200">
                        {['-left-3', '-right-3'].map((side) => (
                            <span
                                key={side}
                                className={cn(
                                    'absolute -top-3 size-6 rounded-full bg-sun-100',
                                    side,
                                )}
                            />
                        ))}
                    </div>
                    <div className="grid place-items-center px-7 py-9">
                        <span className="grid size-44 place-items-center rounded-3xl bg-brand-50 text-brand-800">
                            <QrCode className="size-28" strokeWidth={1.25} />
                        </span>
                    </div>
                </div>
            </div>
        </section>
    );
}
