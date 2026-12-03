import { Head, Link, type InertiaLinkProps } from '@inertiajs/react';
import { ArrowLeft, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import type {
    InputHTMLAttributes,
    ReactNode,
    SelectHTMLAttributes,
} from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { Paginated } from '@/types/tenancy';

type Href = NonNullable<InertiaLinkProps['href']>;

/**
 * A signed-in page with its title, an optional description, and the page's
 * main buttons beside the title. Saved changes and problems appear as toasts.
 */
export function RegistryPage({
    title,
    description,
    actions,
    back,
    children,
}: {
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
    /** A link to the page this one belongs to, shown above the title. */
    back?: { href: Href; label: string };
    children: ReactNode;
}) {
    return (
        <>
            <Head title={title} />
            <div
                data-registry-page
                className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8"
            >
                {back && <BackLink href={back.href}>{back.label}</BackLink>}
                <header
                    className={cn(
                        'flex flex-wrap items-end justify-between gap-x-6 gap-y-4',
                        back && '-mt-3',
                    )}
                >
                    <div data-registry-header className="min-w-0">
                        <h1 className="font-heading text-2xl font-bold tracking-tight text-balance sm:text-3xl">
                            {title}
                        </h1>
                        {description && (
                            <p className="mt-1.5 max-w-prose text-sm text-pretty text-muted-foreground">
                                {description}
                            </p>
                        )}
                    </div>
                    {actions && (
                        <div className="flex flex-wrap items-center gap-2">
                            {actions}
                        </div>
                    )}
                </header>
                {children}
            </div>
        </>
    );
}

/** A card with a heading row; `actions` sit at the right of the heading. */
export function Panel({
    title,
    description,
    actions,
    className,
    children,
}: {
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <section
            data-registry-panel
            className={cn(
                'min-w-0 rounded-2xl border bg-card p-5 shadow-card sm:p-6',
                className,
            )}
        >
            <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
                <div className="min-w-0">
                    <h2 className="text-lg font-bold tracking-tight">
                        {title}
                    </h2>
                    {description && (
                        <p className="mt-1 max-w-prose text-sm text-pretty text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
                {actions && (
                    <div className="flex flex-wrap items-center gap-2">
                        {actions}
                    </div>
                )}
            </div>
            {children}
        </section>
    );
}

export function BackLink({
    href,
    children,
}: {
    href: Href;
    children: ReactNode;
}) {
    return (
        <Link
            href={href}
            className="group inline-flex min-h-9 w-fit items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
            <ArrowLeft
                aria-hidden="true"
                className="size-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transform-none"
            />
            {children}
        </Link>
    );
}

/** Links that switch between views of one page, styled as tabs. */
export function TabNav({
    label,
    className,
    children,
}: {
    label: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <nav
            aria-label={label}
            className={cn(
                'flex w-fit max-w-full [scrollbar-width:none] gap-1 overflow-x-auto rounded-xl border bg-muted/60 p-1',
                className,
            )}
        >
            {children}
        </nav>
    );
}

export function TabLink({
    href,
    current,
    children,
}: {
    href: Href;
    current: boolean;
    children: ReactNode;
}) {
    return (
        <Link
            href={href}
            aria-current={current ? 'page' : undefined}
            className={cn(
                'inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                current
                    ? 'bg-card text-foreground shadow-xs ring-1 ring-border'
                    : 'text-muted-foreground hover:bg-card/70 hover:text-foreground',
            )}
        >
            {children}
        </Link>
    );
}

const tones = {
    success:
        'bg-brand-50 text-brand-800 ring-brand-200 dark:bg-brand-900/50 dark:text-brand-200 dark:ring-brand-800',
    warning:
        'bg-sun-50 text-sun-800 ring-sun-200 dark:bg-sun-950/60 dark:text-sun-200 dark:ring-sun-900',
    danger: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-900',
    neutral: 'bg-muted text-muted-foreground ring-border',
};

/** Picks a colour from the words in a status, such as "Pending review". */
export function statusTone(status: string): keyof typeof tones {
    const words = status.toLowerCase();
    if (
        /reject|suspend|revok|declin|cancel|fail|expire|block|delet|disable|inactive|overdue|invalid/.test(
            words,
        )
    )
        return 'danger';
    if (
        /unverif|unpublish|pend|submit|review|wait|request|invit|process|queue|correction|return/.test(
            words,
        )
    )
        return 'warning';
    if (
        /approv|publish|active|verif|accept|confirm|complete|live|ready|checked|valid/.test(
            words,
        )
    )
        return 'success';

    return 'neutral';
}

export function StatusBadge({
    status,
    tone,
    children,
    className,
}: {
    status: string;
    tone?: keyof typeof tones;
    children?: ReactNode;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset',
                tones[tone ?? statusTone(status)],
                className,
            )}
        >
            <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-current opacity-70"
            />
            {children ?? status}
        </span>
    );
}

/** What a list shows when it has nothing in it yet. */
export function EmptyState({
    title,
    children,
    action,
    className,
}: {
    title?: string;
    children?: ReactNode;
    action?: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'flex flex-col items-center rounded-xl border border-dashed border-border bg-muted/40 px-6 py-8 text-center',
                className,
            )}
        >
            <span
                aria-hidden="true"
                className="grid size-11 place-items-center rounded-full bg-background text-muted-foreground shadow-xs"
            >
                <Inbox className="size-5" />
            </span>
            {title && (
                <p className="mt-3 text-sm font-semibold text-foreground">
                    {title}
                </p>
            )}
            {children && (
                <div
                    className={cn(
                        'max-w-prose text-sm text-pretty text-muted-foreground',
                        title ? 'mt-1' : 'mt-3',
                    )}
                >
                    {children}
                </div>
            )}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}
export function Field({
    label,
    error,
    id,
    ...props
}: InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    error?: string;
    id: string;
}) {
    return (
        <div className="space-y-2">
            <Label htmlFor={id}>{label}</Label>
            <Input
                id={id}
                aria-invalid={!!error}
                aria-describedby={error ? id + '-error' : undefined}
                {...props}
            />
            {error && (
                <p id={id + '-error'} className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}
export function SelectField({
    label,
    error,
    id,
    children,
    ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
    label: string;
    error?: string;
    id: string;
}) {
    return (
        <div className="space-y-2">
            <Label htmlFor={id}>{label}</Label>
            <select
                id={id}
                aria-invalid={!!error}
                aria-describedby={error ? id + '-error' : undefined}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-xs"
                {...props}
            >
                {children}
            </select>
            {error && (
                <p id={id + '-error'} className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}
export function ErrorList({ errors }: { errors: Record<string, string> }) {
    return Object.keys(errors).length > 0 ? (
        <div role="alert" className="space-y-1 text-sm text-destructive">
            {Object.entries(errors).map(([key, value]) => (
                <p key={key}>{value}</p>
            ))}
        </div>
    ) : null;
}
export function Pager({
    data,
    label = 'Pagination',
    preserveScroll,
}: {
    data: Omit<Paginated<unknown>, 'data'>;
    label?: string;
    preserveScroll?: boolean;
}) {
    const pages = data.last_page > 1;

    return (
        <nav
            aria-label={label}
            className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
        >
            <span className="text-sm text-muted-foreground tabular-nums">
                {data.total.toLocaleString()}{' '}
                {data.total === 1 ? 'record' : 'records'}
                {pages && ` · Page ${data.current_page} of ${data.last_page}`}
            </span>
            {pages && (
                <div className="flex gap-2">
                    {data.prev_page_url ? (
                        <Button variant="outline" size="sm" asChild>
                            <Link
                                href={data.prev_page_url}
                                preserveScroll={preserveScroll}
                            >
                                <ChevronLeft aria-hidden="true" /> Previous
                            </Link>
                        </Button>
                    ) : (
                        <Button variant="outline" size="sm" disabled>
                            <ChevronLeft aria-hidden="true" /> Previous
                        </Button>
                    )}
                    {data.next_page_url ? (
                        <Button variant="outline" size="sm" asChild>
                            <Link
                                href={data.next_page_url}
                                preserveScroll={preserveScroll}
                            >
                                Next <ChevronRight aria-hidden="true" />
                            </Link>
                        </Button>
                    ) : (
                        <Button variant="outline" size="sm" disabled>
                            Next <ChevronRight aria-hidden="true" />
                        </Button>
                    )}
                </div>
            )}
        </nav>
    );
}
