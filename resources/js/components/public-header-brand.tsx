import { Compass } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { HeaderLogoSize } from '@/types/landing-page';

const logoSizeClasses: Record<HeaderLogoSize, string> = {
    standard: 'h-9',
    large: 'h-14',
    'extra-large': 'h-18',
};

export default function PublicHeaderBrand({
    siteName,
    showSiteName,
    logoUrl,
    logoSize,
    headerImageUrl,
}: {
    siteName: string;
    showSiteName: boolean;
    logoUrl: string | null;
    logoSize: HeaderLogoSize;
    headerImageUrl: string | null;
}) {
    return (
        <>
            {headerImageUrl ? (
                <img
                    src={headerImageUrl}
                    alt=""
                    className="h-12 w-48 max-w-full min-w-0 object-contain object-left"
                />
            ) : logoUrl ? (
                <img
                    src={logoUrl}
                    alt=""
                    className={cn(
                        'w-auto max-w-[min(100%,12rem)] min-w-0 object-contain',
                        logoSizeClasses[logoSize],
                    )}
                />
            ) : (
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-700 text-white">
                    <Compass
                        className="size-6"
                        strokeWidth={1.75}
                        aria-hidden="true"
                    />
                </span>
            )}
            <span
                className={showSiteName ? 'min-w-0 wrap-anywhere' : 'sr-only'}
            >
                {siteName}
            </span>
        </>
    );
}
