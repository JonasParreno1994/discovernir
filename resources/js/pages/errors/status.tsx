import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import PublicLayout from '@/layouts/public-layout';
import { formatUiLabel } from '@/lib/utils';
import { home } from '@/routes';
export default function ErrorStatus({
    status,
    message,
}: {
    status: number;
    message: string;
}) {
    return (
        <PublicLayout>
            <Head title={String(status)} />
            <div className="max-w-xl space-y-5 py-20 sm:py-28">
                <p className="font-heading text-6xl font-extrabold tracking-tight text-sun-600 sm:text-7xl">
                    <span className="sr-only">Error </span>
                    {status}
                </p>
                <h1 className="text-3xl font-bold tracking-tight text-brand-950 sm:text-4xl">
                    {formatUiLabel(message)}
                </h1>
                <p className="text-muted-foreground">
                    Return to the home page or contact your organization
                    administrator if access needs review.
                </p>
                <Button asChild variant="highlight" size="lg">
                    <Link href={home()}>Return Home</Link>
                </Button>
            </div>
        </PublicLayout>
    );
}
