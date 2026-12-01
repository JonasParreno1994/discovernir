import { usePage } from '@inertiajs/react';
import { Compass } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function AppLogo() {
    const { name, siteLogoUrl } = usePage().props;

    return (
        <>
            <div
                className={cn(
                    'flex size-8 shrink-0 items-center justify-center',
                    siteLogoUrl
                        ? 'rounded-md bg-white p-0.5'
                        : 'rounded-lg bg-sidebar-primary text-sidebar-primary-foreground',
                )}
            >
                {siteLogoUrl ? (
                    <img
                        src={siteLogoUrl}
                        alt=""
                        className="size-full object-contain"
                    />
                ) : (
                    <Compass
                        className="size-5"
                        strokeWidth={2}
                        aria-hidden="true"
                    />
                )}
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="truncate font-heading text-base leading-tight font-bold tracking-tight text-sidebar-accent-foreground">
                    {name}
                </span>
            </div>
        </>
    );
}
