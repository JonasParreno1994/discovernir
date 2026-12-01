import { Head, Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import TourismLoginForm from '@/components/tourism-login-form';
import PublicLayout from '@/layouts/public-layout';
import { account, login } from '@/routes/enterprise';

export default function EnterpriseLogin() {
    return (
        <PublicLayout>
            <Head title="Enterprise Login" />
            <div className="mx-auto max-w-md py-8 sm:py-16">
                <section
                    aria-labelledby="enterprise-login-title"
                    className="rounded-3xl border border-border bg-white p-6 shadow-lift sm:p-9"
                >
                    <header className="mb-7">
                        <h1
                            id="enterprise-login-title"
                            className="font-heading text-3xl leading-tight font-bold tracking-tight text-brand-950 sm:text-4xl"
                        >
                            Enterprise Login
                        </h1>
                        <p className="mt-3 text-sm leading-6 text-stone-600">
                            Sign in to track your application or open your
                            enterprise workspace.
                        </p>
                    </header>
                    <TourismLoginForm
                        action={login()}
                        submitClassName="min-h-11 bg-highlight text-highlight-foreground hover:bg-highlight-hover"
                    />
                    <div className="mt-6 border-t border-stone-200 pt-5 text-sm">
                        <p className="text-stone-600">
                            Need an enterprise account?
                        </p>
                        <Link
                            href={account()}
                            className="inline-flex min-h-11 items-center gap-2 rounded-sm font-semibold text-brand-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                            Register an establishment
                            <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                    </div>
                </section>
            </div>
        </PublicLayout>
    );
}
