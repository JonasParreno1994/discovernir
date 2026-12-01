import { usePage } from '@inertiajs/react';
import { Compass } from 'lucide-react';

export default function AppLogo() {
    const { name, siteLogoUrl } = usePage().props;

    return (
        <>
            <div className="flex size-8 shrink-0 items-center justify-center">
                {siteLogoUrl ? (
                    <img
                        src={siteLogoUrl}
                        alt=""
                        className="size-full object-contain"
                    />
                ) : (
                    <Compass
                        className="size-6"
                        strokeWidth={1.5}
                        aria-hidden="true"
                    />
                )}
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="mb-0.5 truncate leading-tight font-semibold">
                    {name}
                </span>
            </div>
        </>
    );
}
