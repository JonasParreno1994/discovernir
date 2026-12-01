import { Head, Link, usePage } from '@inertiajs/react';
import type {
    InputHTMLAttributes,
    ReactNode,
    SelectHTMLAttributes,
} from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Paginated } from '@/types/tenancy';
export function RegistryPage({
    title,
    description,
    children,
}: {
    title: string;
    description?: string;
    children: ReactNode;
}) {
    const { flash } = usePage().props;
    return (
        <>
            <Head title={title} />
            <div
                data-registry-page
                className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8"
            >
                <header data-registry-header>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                        {title}
                    </h1>
                    {description && (
                        <p className="mt-1.5 max-w-prose text-sm text-muted-foreground">
                            {description}
                        </p>
                    )}
                </header>
                {flash.success && (
                    <p
                        role="status"
                        className="rounded-xl border border-primary/30 bg-accent p-4 text-sm font-medium text-accent-foreground"
                    >
                        {flash.success}
                    </p>
                )}
                {flash.error && (
                    <p
                        role="alert"
                        className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm font-medium text-destructive-foreground"
                    >
                        {flash.error}
                    </p>
                )}
                {children}
            </div>
        </>
    );
}
export function Panel({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <section
            data-registry-panel
            className="min-w-0 rounded-2xl border bg-card p-5 shadow-card sm:p-6"
        >
            <h2 className="mb-4 text-lg font-bold tracking-tight">{title}</h2>
            {children}
        </section>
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
    return (
        <nav
            aria-label={label}
            className="mt-4 flex items-center justify-between gap-3"
        >
            <span className="text-sm text-muted-foreground">
                {data.total} records · Page {data.current_page} of{' '}
                {data.last_page}
            </span>
            <div className="flex gap-2">
                {data.prev_page_url && (
                    <Button variant="outline" asChild>
                        <Link
                            href={data.prev_page_url}
                            preserveScroll={preserveScroll}
                        >
                            Previous
                        </Link>
                    </Button>
                )}
                {data.next_page_url && (
                    <Button variant="outline" asChild>
                        <Link
                            href={data.next_page_url}
                            preserveScroll={preserveScroll}
                        >
                            Next
                        </Link>
                    </Button>
                )}
            </div>
        </nav>
    );
}
