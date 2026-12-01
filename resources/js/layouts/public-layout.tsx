import { Link, usePage } from '@inertiajs/react';
import { ArrowUpRight, Compass } from 'lucide-react';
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
    // Error pages can render outside the shared Inertia props.
    const { auth, display, tenancy } = usePage().props as Partial<
        ReturnType<typeof usePage>['props']
    >;
    const siteName = display?.content.site_name ?? 'Discover NIR';
    const defaultFooterText = display
        ? display.content.footer_text
        : 'Connecting tourism across the Negros Island Region.';
    const footerText = footer?.text ?? defaultFooterText;
    return (
        <div
            className={cn(
                'public-site bg-white text-stone-900 selection:bg-sun-200 selection:text-brand-950',
                fitViewport
                    ? 'flex h-dvh flex-col overflow-hidden'
                    : 'flex min-h-screen flex-col',
            )}
        >
            <a
                href="#main"
                className="sr-only z-50 rounded-md bg-white p-3 text-brand-900 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
            >
                Skip To Content
            </a>
            <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-white/95 backdrop-blur-sm">
                <nav
                    className={cn(
                        'mx-auto items-center gap-x-5 gap-y-2 py-3',
                        wide ? 'max-w-[110rem] px-3 sm:px-6' : 'max-w-7xl px-6',
                        pageTitle
                            ? 'grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]'
                            : 'flex flex-wrap justify-between',
                    )}
                    aria-label="Public Navigation"
                >
                    <Link
                        href={home()}
                        className="flex min-w-0 items-center gap-2.5 rounded-md font-heading text-xl font-bold tracking-tight text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-4"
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
                        <h1 className="col-span-2 row-start-2 font-heading text-2xl font-bold tracking-tight text-brand-950 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:text-center sm:text-3xl">
                            {pageTitle}
                        </h1>
                    )}
                    {navigation ?? (
                        <Link
                            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-input px-5 text-sm font-semibold text-brand-900 transition-colors hover:border-brand-600 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-4"
                            href={
                                tenancy?.touristPortal
                                    ? touristAccount()
                                    : auth?.user
                                      ? dashboard()
                                      : enterpriseSignIn()
                            }
                        >
                            {tenancy?.touristPortal
                                ? 'My Tourist Account'
                                : auth?.user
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
                    'mx-auto w-full',
                    fullWidthMain
                        ? undefined
                        : wide
                          ? 'max-w-[110rem] px-3 sm:px-6'
                          : 'max-w-7xl px-6',
                    fitViewport ? 'min-h-0 flex-1' : 'grow',
                )}
            >
                {children}
            </main>
            <footer
                className={cn(
                    'shrink-0',
                    fitViewport
                        ? 'border-t border-border'
                        : 'border-t-4 border-sun-500 bg-brand-900',
                )}
            >
                <div
                    className={cn(
                        'mx-auto flex max-w-7xl flex-col justify-between px-6 sm:flex-row sm:items-center',
                        fitViewport ? 'gap-1 py-2' : 'gap-4 py-9',
                    )}
                >
                    <span
                        className={
                            fitViewport
                                ? 'text-sm font-semibold text-brand-900'
                                : 'flex items-center gap-2 font-heading text-xl font-bold tracking-tight text-white'
                        }
                    >
                        {!fitViewport && (
                            <Compass
                                className="size-6 shrink-0 text-sun-400"
                                strokeWidth={1.75}
                                aria-hidden="true"
                            />
                        )}
                        {footer?.name ?? siteName}
                    </span>
                    {footerText && (
                        <p
                            className={cn(
                                'leading-6 break-words whitespace-pre-line',
                                fitViewport
                                    ? 'text-xs text-stone-600'
                                    : 'max-w-xl text-sm text-brand-100',
                            )}
                        >
                            {footerText}
                        </p>
                    )}
                </div>
            </footer>
        </div>
    );
}
