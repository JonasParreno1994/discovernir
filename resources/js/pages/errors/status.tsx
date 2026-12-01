import { Head, Link } from '@inertiajs/react';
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
            <div className="max-w-xl space-y-5">
                <p className="text-sm text-muted-foreground">Error {status}</p>
                <h1 className="text-3xl font-semibold">
                    {formatUiLabel(message)}
                </h1>
                <p className="text-muted-foreground">
                    Return to the home page or contact your organization
                    administrator if access needs review.
                </p>
                <Link href={home()} className="underline">
                    Return Home
                </Link>
            </div>
        </PublicLayout>
    );
}
