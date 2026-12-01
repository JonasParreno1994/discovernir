import { Head, Link } from '@inertiajs/react';
import { ArrowRight, ClipboardCheck, FileCheck2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PublicLayout from '@/layouts/public-layout';
import { signIn } from '@/routes/enterprise';
import EnterpriseForm, { type EnterpriseFormProps } from './form';

type AccountProps = Pick<
    EnterpriseFormProps,
    'provinces' | 'lgus' | 'barangays' | 'categories'
> & { passwordRules: string };

export default function Account(props: AccountProps) {
    return (
        <PublicLayout>
            <Head title="Enterprise Registration" />
            <div className="py-8 scheme-light [--background:white] [--border:var(--color-stone-200)] [--card-foreground:var(--color-stone-900)] [--card:white] [--destructive:var(--color-red-700)] [--input:var(--color-stone-300)] [--muted-foreground:var(--color-stone-600)] [--ring:var(--color-teal-700)] sm:py-12">
                <header className="rounded-3xl bg-teal-950 bg-[radial-gradient(ellipse_at_top_right,var(--color-teal-800),transparent_62%)] px-6 py-8 text-white sm:px-10 sm:py-10">
                    <h1 className="max-w-2xl font-serif text-4xl leading-tight sm:text-5xl">
                        Register a tourism enterprise
                    </h1>
                    <p className="mt-4 max-w-xl leading-relaxed text-teal-50/90">
                        Create an account and submit your establishment for
                        review by the city or municipality where it operates.
                    </p>
                </header>

                <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-8">
                    <aside className="space-y-4 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
                        <section className="rounded-2xl border border-stone-200 bg-white p-5">
                            <FileCheck2
                                aria-hidden="true"
                                className="size-5 text-teal-800"
                            />
                            <h2 className="mt-3 font-semibold text-teal-950">
                                Before you start
                            </h2>
                            <p className="mt-2 text-sm leading-6 text-stone-600">
                                Have a copy of your business permit, its number
                                and expiry date, and contact details for your
                                authorized representative.
                            </p>
                            <div
                                id="sign-in"
                                className="mt-4 scroll-mt-6 border-t border-stone-200 pt-4"
                            >
                                <p className="text-sm text-stone-600">
                                    Already have an account?
                                </p>
                                <Button
                                    variant="outline"
                                    asChild
                                    className="mt-2 min-h-11 w-full justify-between border-teal-800/25 text-teal-950 hover:bg-teal-50"
                                >
                                    <Link href={signIn()}>
                                        Enterprise Login{' '}
                                        <ArrowRight aria-hidden="true" />
                                    </Link>
                                </Button>
                            </div>
                        </section>
                        <section className="rounded-2xl border border-teal-900/10 bg-teal-50/70 p-5">
                            <ClipboardCheck
                                aria-hidden="true"
                                className="size-5 text-teal-800"
                            />
                            <h2 className="mt-3 font-semibold text-teal-950">
                                After you submit
                            </h2>
                            <p className="mt-2 text-sm leading-6 text-stone-700">
                                Track your application online and respond to any
                                changes your local tourism office requests.
                            </p>
                        </section>
                    </aside>

                    <div className="min-w-0 lg:col-start-1 lg:row-start-1">
                        <EnterpriseForm {...props} />
                    </div>
                </div>
            </div>
        </PublicLayout>
    );
}
