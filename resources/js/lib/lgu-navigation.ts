import {
    Building2,
    CalendarDays,
    ChartColumn,
    ClipboardCheck,
    FileUp,
    Images,
    MapPinned,
    NotebookTabs,
} from 'lucide-react';
import { index as imports } from '@/routes/arrival-imports';
import { index as accommodationHistory } from '@/routes/accommodation-history';
import { index as reports } from '@/routes/arrival-reports';
import { index as sources } from '@/routes/arrival-sources';
import { queue as arrivalReview } from '@/routes/arrivals';
import { queue as enterpriseQueue } from '@/routes/enterprise-reviews';
import { index as spots, show as showSpot } from '@/routes/catalog';
import { index as arrivals } from '@/routes/lgu-enterprise-arrivals';
import { index as gallery } from '@/routes/lgu-gallery';
import { index as activities } from '@/routes/lgu-tourism';
import { index as moderation } from '@/routes/moderation';
import type { NavItem } from '@/types';
import type { Tenancy } from '@/types/tenancy';

type WorkspaceLink = NavItem & { description: string };

export function lguNavigation(tenancy: Tenancy) {
    const tourism: WorkspaceLink[] = [];
    const reporting: WorkspaceLink[] = [];
    const review: WorkspaceLink[] = [];

    if (tenancy.catalogKind === 'attraction')
        tourism.push({
            title: 'Tourism Spots',
            href: spots('attraction'),
            matchPaths: [showSpot(0).url.replace(/\/0$/, '')],
            icon: MapPinned,
            description:
                'Manage attraction listings, photos, and what appears on the landing page.',
        });
    if (tenancy.canManageLguTourism)
        tourism.push({
            title: 'Activities & Local Products',
            href: activities(),
            icon: CalendarDays,
            description:
                'Manage the calendar of fiestas, festivals, and events alongside local products.',
        });
    if (tenancy.canManageLguGallery)
        tourism.push({
            title: 'Public Gallery',
            href: gallery(),
            icon: Images,
            description:
                'Manage the photos visitors see when browsing your LGU.',
        });
    if (tenancy.canViewEnterpriseArrivals)
        reporting.push(
            {
                title: 'Enterprise Tourist Arrivals',
                href: arrivals(),
                icon: ChartColumn,
                description:
                    'Compare guest arrivals, overnight stays, and day tours by enterprise.',
            },
            {
                title: 'History Accommodation Data',
                href: accommodationHistory(),
                icon: Building2,
                description:
                    'Upload historical occupancy, room inventory, and guest capacity reports.',
            },
        );
    if (tenancy.canManageArrivals)
        reporting.push(
            {
                title: 'Arrival Imports',
                href: imports(),
                icon: FileUp,
                description:
                    'Download the CSV template and submit counts for review.',
            },
            {
                title: 'Arrival Reports',
                href: reports(),
                icon: NotebookTabs,
                description:
                    'View approved counts from your office’s reporting sources.',
            },
            {
                title: 'Arrival Sources & Dictionary',
                href: sources(),
                icon: NotebookTabs,
                description:
                    'Register evidence sources and look up reporting metrics.',
            },
        );
    if (tenancy.canReviewEnterpriseApplications)
        review.push({
            title: 'Enterprise Applications',
            href: enterpriseQueue(),
            icon: Building2,
            description: 'Review tourism enterprise registrations in your LGU.',
        });
    if (tenancy.canReviewCatalog)
        review.push({
            title: 'Tourism Listing Review',
            href: moderation(),
            icon: ClipboardCheck,
            description:
                'Review submitted tourism listings and publication status.',
        });
    if (tenancy.canReviewArrivals)
        review.push({
            title: 'Arrival Review Queue',
            href: arrivalReview(),
            icon: ClipboardCheck,
            description:
                'Verify arrival counts submitted by your office and local enterprises.',
        });

    return [
        { label: 'Tourism Content', items: tourism },
        { label: 'Arrivals & Reporting', items: reporting },
        { label: 'Reviews', items: review },
    ].filter(({ items }) => items.length > 0);
}
