import { Link, usePage } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import PublicHeaderBrand from '@/components/public-header-brand';
import { cn } from '@/lib/utils';
import { dashboard, home } from '@/routes';
import { signIn as enterpriseSignIn } from '@/routes/enterprise';
import { index as touristAccount } from '@/routes/tourist';
export default function PublicLayout({
    children,
    navigation,
    pageTitle,
    wide = false,
    fitViewport = false,
    fullWidthMain = false,
    footer,
}: {
    children: ReactNode;
    navigation?: ReactNode;
    pageTitle?: string;
    wide?: boolean;
    fitViewport?: boolean;
    fullWidthMain?: boolean;
    footer?: { name: string; text: string };
}) {
    const { auth, display, tenancy } = usePage().props;
    const siteName = display?.content.site_name ?? 'Discover NIR';
    const defaultFooterText = display
        ? display.content.footer_text
        : 'Connecting tourism across the Negros Island Region.';
    const footerText = footer?.text ?? defaultFooterText;
    return (
        <div
            className={cn(
                'bg-[#faf9f5] text-stone-900 selection:bg-teal-200 selection:text-teal-950',
                fitViewport
                    ? 'flex h-dvh flex-col overflow-hidden'
                    : 'min-h-screen',
            )}
        >
            <a
                href="#main"
                className="sr-only z-50 rounded-md bg-white p-3 text-teal-900 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
            >
                Skip To Content
            </a>
            <header className="shrink-0 border-b border-stone-200">
                <nav
                    className={cn(
                        'mx-auto items-center gap-x-5 gap-y-2 py-4',
                        wide ? 'max-w-[110rem] px-3 sm:px-6' : 'max-w-6xl px-6',
                        pageTitle
                            ? 'grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]'
                            : 'flex flex-wrap justify-between',
                    )}
                    aria-label="Public Navigation"
                >
                    <Link
                        href={home()}
                        className="flex min-w-0 items-center gap-2.5 rounded-md text-lg font-semibold tracking-tight text-teal-950 focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                        <PublicHeaderBrand
                            siteName={siteName}
                            showSiteName={
                                display?.content.show_header_site_name ?? true
                            }
                            logoUrl={display?.logo_url ?? null}
                            headerImageUrl={display?.header_image_url ?? null}
                            logoSize={
                                display?.content.header_logo_size ?? 'standard'
                            }
                        />
                    </Link>
                    {pageTitle && (
                        <h1 className="col-span-2 row-start-2 font-serif text-2xl text-teal-950 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:text-center sm:text-3xl">
                            {pageTitle}
                        </h1>
                    )}
                    {navigation ?? (
                        <Link
                            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 px-5 text-sm font-medium text-teal-950 transition-colors hover:border-teal-800 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-4"
                            href={
                                tenancy.touristPortal
                                    ? touristAccount()
                                    : auth.user
                                      ? dashboard()
                                      : enterpriseSignIn()
                            }
                        >
                            {tenancy.touristPortal
                                ? 'My Tourist Account'
                                : auth.user
                                  ? 'My Dashboard'
                                  : 'Enterprise Login'}
                            <ArrowUpRight
                                className="size-4 shrink-0"
                                aria-hidden="true"
                            />
                        </Link>
                    )}
                </nav>
            </header>
            <main
                id="main"
                className={cn(
                    'mx-auto',
                    fullWidthMain
                        ? 'w-full'
                        : wide
                          ? 'max-w-[110rem] px-3 sm:px-6'
                          : 'max-w-6xl px-6',
                    fitViewport && 'min-h-0 w-full flex-1',
                )}
            >
                {children}
            </main>
            <footer className="shrink-0 border-t border-stone-200">
                <div
                    className={cn(
                        'mx-auto flex max-w-6xl flex-col justify-between px-6 sm:flex-row',
                        fitViewport ? 'gap-1 py-2' : 'gap-3 py-7',
                    )}
                >
                    <span className="text-sm font-semibold text-teal-950">
                        {footer?.name ?? siteName}
                    </span>
                    {footerText && (
                        <p className="text-xs leading-6 break-words whitespace-pre-line text-stone-500">
                            {footerText}
                        </p>
                    )}
                </div>
            </footer>
        </div>
    );
}
