import { Link, usePage } from '@inertiajs/react';
import { ArrowUpRight, Compass } from 'lucide-react';
import type { ReactNode } from 'react';
import { home, register, dashboard } from '@/routes';
export default function PublicLayout({ children }: { children: ReactNode }) {
    const { auth } = usePage().props;
    return (
        <div className="min-h-screen bg-[#faf9f5] text-stone-900 selection:bg-teal-200 selection:text-teal-950">
            <a
                href="#main"
                className="sr-only z-50 rounded-md bg-white p-3 text-teal-900 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
            >
                Skip to content
            </a>
            <header className="border-b border-stone-200">
                <nav
                    className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5"
                    aria-label="Public navigation"
                >
                    <Link
                        href={home()}
                        className="flex items-center gap-2.5 rounded-md text-lg font-semibold tracking-tight text-teal-950 focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                        <Compass
                            className="size-8"
                            strokeWidth={1.5}
                            aria-hidden="true"
                        />
                        Discover NIR
                    </Link>
                    <Link
                        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 px-5 text-sm font-medium text-teal-950 transition-colors hover:border-teal-800 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-4"
                        href={
                            auth.user
                                ? dashboard()
                                : `${register().url}#sign-in`
                        }
                    >
                        {auth.user ? 'My dashboard' : 'LGU sign in'}
                        <ArrowUpRight className="size-4" aria-hidden="true" />
                    </Link>
                </nav>
            </header>
            <main id="main" className="mx-auto max-w-6xl px-6">
                {children}
            </main>
            <footer className="border-t border-stone-200">
                <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3 px-6 py-7 sm:flex-row">
                    <span className="text-sm font-semibold text-teal-950">
                        Discover NIR
                    </span>
                    <p className="text-xs leading-6 text-stone-500">
                        Connecting tourism across the Negros Island Region.
                    </p>
                </div>
            </footer>
        </div>
    );
}
