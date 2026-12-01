import { Link } from '@inertiajs/react';
import { ArrowRight, Building2, Landmark, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import EnterpriseRegistrationDialog from '@/components/enterprise-registration-dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { dashboard, register } from '@/routes';
import { signIn as enterpriseSignIn } from '@/routes/enterprise';
import type { LandingPageContent } from '@/types/landing-page';

const enterpriseSteps = [
    {
        title: 'Prepare',
        description:
            'Have your business permit, its number and expiry date, and your contact details ready.',
    },
    {
        title: 'Submit',
        description:
            'Send the application to the city or municipality where you operate.',
    },
    {
        title: 'Track',
        description:
            'Follow the review online. Your workspace opens once you are approved.',
    },
];

function PartnerCard({
    icon: Icon,
    title,
    description,
    stepsTitle,
    steps,
    orange = false,
    children,
}: {
    icon: LucideIcon;
    title: string;
    description: string;
    stepsTitle: string;
    steps: { title: string; description: string }[];
    orange?: boolean;
    children?: ReactNode;
}) {
    return (
        <article
            className={cn(
                'flex min-w-0 flex-col rounded-3xl p-6 sm:p-9',
                orange ? 'bg-sun-50' : 'bg-brand-50',
            )}
        >
            <span
                className={cn(
                    'grid size-14 place-items-center rounded-2xl text-white',
                    orange ? 'bg-sun-600' : 'bg-brand-700',
                )}
            >
                <Icon aria-hidden="true" className="size-7" />
            </span>
            <h3 className="mt-5 font-heading text-2xl font-bold tracking-tight text-brand-950">
                {title}
            </h3>
            <p className="mt-2 leading-relaxed text-stone-700">{description}</p>
            {steps.length > 0 && (
                <>
                    <h4 className="mt-7 font-semibold text-brand-950">
                        {stepsTitle}
                    </h4>
                    <ol className="mt-4">
                        {steps.map((step, index) => (
                            <li
                                key={index}
                                className="relative flex gap-4 pb-5 last:pb-0"
                            >
                                {index < steps.length - 1 && (
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'absolute top-8 bottom-0 left-[0.9375rem] w-0.5',
                                            orange
                                                ? 'bg-sun-200'
                                                : 'bg-brand-200',
                                        )}
                                    />
                                )}
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'grid size-8 shrink-0 place-items-center rounded-full bg-white text-sm font-bold tabular-nums',
                                        orange
                                            ? 'text-sun-700'
                                            : 'text-brand-700',
                                    )}
                                >
                                    {index + 1}
                                </span>
                                <div className="min-w-0 pt-1">
                                    <strong className="block font-semibold break-words text-brand-950">
                                        {step.title}
                                    </strong>
                                    <p className="text-sm leading-relaxed break-words whitespace-pre-line text-stone-700">
                                        {step.description}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </>
            )}
            {children && (
                <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
                    {children}
                </div>
            )}
        </article>
    );
}

export default function TourismPartners({
    content,
    signedIn,
    tourist,
}: {
    content: LandingPageContent;
    signedIn: boolean;
    tourist: boolean;
}) {
    return (
        <section
            id="tourism-partners"
            aria-labelledby="partners-heading"
            className="mx-auto max-w-7xl px-6 py-16 sm:py-24"
        >
            <h2
                id="partners-heading"
                className="font-heading text-4xl font-bold tracking-tight text-brand-950 sm:text-5xl"
            >
                Tourism Partners
            </h2>
            <div className="mt-9 grid gap-5 lg:grid-cols-2 lg:gap-6">
                <PartnerCard
                    icon={Landmark}
                    title="LGU Tourism Offices"
                    description="Publish your city or municipality’s attractions, events, and local products."
                    stepsTitle={content.registration_title}
                    steps={content.registration_steps}
                >
                    {!tourist && (
                        <>
                            <Button
                                asChild
                                size="lg"
                                className="h-auto min-h-11 whitespace-normal"
                            >
                                <Link
                                    href={signedIn ? dashboard() : register()}
                                >
                                    {signedIn
                                        ? 'Open Dashboard'
                                        : content.registration_button}
                                    <ArrowRight aria-hidden="true" />
                                </Link>
                            </Button>
                            {!signedIn && (
                                <Button
                                    asChild
                                    variant="outline"
                                    size="lg"
                                    className="h-auto min-h-11 whitespace-normal"
                                >
                                    <Link href={`${register.url()}#sign-in`}>
                                        {content.sign_in_button}
                                    </Link>
                                </Button>
                            )}
                        </>
                    )}
                </PartnerCard>
                <PartnerCard
                    orange
                    icon={Building2}
                    title="Tourism Enterprises"
                    description="Register your tourism business or track an existing application."
                    stepsTitle="How Enterprise Registration Works"
                    steps={enterpriseSteps}
                >
                    <EnterpriseRegistrationDialog signedIn={signedIn} />
                    {!signedIn && (
                        <Button
                            asChild
                            variant="outline"
                            size="lg"
                            className="h-auto min-h-11 whitespace-normal"
                        >
                            <Link href={enterpriseSignIn()}>
                                Enterprise Login
                            </Link>
                        </Button>
                    )}
                </PartnerCard>
            </div>
        </section>
    );
}
