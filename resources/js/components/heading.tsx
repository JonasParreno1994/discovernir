export default function Heading({
    title,
    description,
    variant = 'default',
}: {
    title: string;
    description?: string;
    variant?: 'default' | 'small';
}) {
    if (variant === 'small') {
        return (
            <header>
                <h2 className="mb-0.5 text-lg font-bold tracking-tight">
                    {title}
                </h2>
                {description && (
                    <p className="text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
            </header>
        );
    }

    return (
        <header data-registry-header className="mb-8">
            <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                {title}
            </h1>
            {description && (
                <p className="mt-1.5 text-sm text-muted-foreground">
                    {description}
                </p>
            )}
        </header>
    );
}
