import { Link, usePage } from '@inertiajs/react';
import { Compass } from 'lucide-react';
import LandscapeScene from '@/components/landscape-scene';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { name, siteLogoUrl } = usePage().props;

    return (
        <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div
                aria-hidden="true"
                className="relative hidden overflow-hidden bg-brand-900 lg:block"
            >
                <LandscapeScene className="absolute inset-0" />
                <p className="absolute top-10 left-10 font-heading text-2xl font-bold tracking-tight text-white">
                    {name}
                </p>
            </div>
            <div className="flex items-center justify-center p-6 md:p-10">
                <div className="w-full max-w-sm">
                    <div className="flex flex-col gap-8">
                        <div className="flex flex-col items-center gap-4">
                            <Link
                                href={home()}
                                className="flex flex-col items-center gap-2 font-medium"
                            >
                                <div className="mb-1 flex size-14 items-center justify-center">
                                    {siteLogoUrl ? (
                                        <img
                                            src={siteLogoUrl}
                                            alt=""
                                            className="size-full object-contain"
                                        />
                                    ) : (
                                        <span className="grid size-full place-items-center rounded-2xl bg-brand-700 text-white">
                                            <Compass
                                                className="size-8"
                                                strokeWidth={1.75}
                                                aria-hidden="true"
                                            />
                                        </span>
                                    )}
                                </div>
                                <span className="sr-only">{title}</span>
                            </Link>

                            <div className="space-y-2 text-center">
                                <h1 className="text-3xl font-bold tracking-tight">
                                    {title}
                                </h1>
                                <p className="text-center text-sm text-muted-foreground">
                                    {description}
                                </p>
                            </div>
                        </div>
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
