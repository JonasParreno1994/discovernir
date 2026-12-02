import { formatUiLabel } from '@/lib/utils';
import { Link, useForm, usePage } from '@inertiajs/react';
import { Eye, ImageIcon, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Pager, Panel, RegistryPage } from '@/components/registry-ui';
import { create, index, show } from '@/routes/catalog';
import { index as capacityPlanning } from '@/routes/catalog/capacity';
import { index as manageOffers } from '@/routes/enterprise/offers';
import type { CatalogIndexProps } from '@/types/catalog';
import type { EnterpriseService } from '@/types/enterprise-page';
import { formatPrice, type ManagedOffer } from '@/types/reservations';
import type { Paginated } from '@/types/tenancy';

type EnterpriseCatalog = {
    offers: Paginated<ManagedOffer>;
    services: EnterpriseService[];
};

function TourismSpotsTable({ listings }: Pick<CatalogIndexProps, 'listings'>) {
    return (
        <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[40rem] text-left text-sm">
                <thead>
                    <tr>
                        <th scope="col" className="px-4 py-3">
                            Tourism Spot
                        </th>
                        <th scope="col" className="px-4 py-3">
                            Category
                        </th>
                        <th scope="col" className="px-4 py-3">
                            Status
                        </th>
                        <th scope="col" className="px-4 py-3">
                            Actions
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {listings.data.map((row) => {
                        const revision = row.latest_revision;
                        const title =
                            revision?.title ?? `Tourism spot #${row.id}`;
                        const current = Boolean(
                            revision &&
                            row.published_revision_id === revision.id,
                        );
                        const url = show(row.id).url;

                        return (
                            <tr
                                key={row.id}
                                className="border-t transition-colors hover:bg-muted/50"
                            >
                                <th
                                    scope="row"
                                    className="px-4 py-3 font-semibold wrap-anywhere"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-lg border bg-secondary text-secondary-foreground">
                                            {row.thumbnail ? (
                                                <img
                                                    src={row.thumbnail.url}
                                                    alt={row.thumbnail.alt_text}
                                                    width={80}
                                                    height={56}
                                                    loading="lazy"
                                                    className="size-full object-cover"
                                                />
                                            ) : (
                                                <ImageIcon
                                                    className="size-5"
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </div>
                                        <span>{title}</span>
                                    </div>
                                </th>
                                <td className="px-4 py-3 text-muted-foreground">
                                    {revision?.data.category?.name ?? '—'}
                                </td>
                                <td className="px-4 py-3">
                                    <span
                                        className={
                                            current
                                                ? 'rounded-full bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground'
                                                : 'rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground'
                                        }
                                    >
                                        {current
                                            ? 'Published'
                                            : formatUiLabel(
                                                  revision?.status ??
                                                      'Unavailable',
                                              )}
                                    </span>
                                    {revision && (
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            Revision {revision.version}
                                            {row.published_revision_id &&
                                            !current
                                                ? ' · Earlier revision public'
                                                : ''}
                                        </p>
                                    )}
                                </td>
                                <td className="px-4 py-3">
                                    <div className="flex flex-wrap gap-1">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            asChild
                                        >
                                            <Link
                                                href={url}
                                                aria-label={`View ${title}`}
                                            >
                                                <Eye aria-hidden="true" /> View
                                            </Link>
                                        </Button>
                                        {row.actions?.edit && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                asChild
                                            >
                                                <Link
                                                    href={`${url}#edit-listing`}
                                                    aria-label={`Edit ${title}`}
                                                >
                                                    <Pencil aria-hidden="true" />{' '}
                                                    Edit
                                                </Link>
                                            </Button>
                                        )}
                                        {row.actions?.delete && (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="text-destructive hover:text-destructive"
                                                asChild
                                            >
                                                <Link
                                                    href={`${url}#delete-listing`}
                                                    aria-label={`Delete ${title}`}
                                                >
                                                    <Trash2 aria-hidden="true" />{' '}
                                                    Delete
                                                </Link>
                                            </Button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function EnterpriseOfferings({ offers, services }: EnterpriseCatalog) {
    return (
        <>
            <Panel title="Rooms and Bookable Offers">
                {offers.data.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                        No rooms or day-use offers have been added yet.
                    </p>
                )}
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {offers.data.map((offer) => (
                        <li
                            key={offer.id}
                            className="min-w-0 overflow-hidden rounded-lg border"
                        >
                            {offer.photos[0] && (
                                <img
                                    src={offer.photos[0].url}
                                    alt={`${offer.name} cover`}
                                    className="aspect-video w-full object-cover"
                                    loading="lazy"
                                />
                            )}
                            <div className="space-y-2 p-4 text-sm wrap-anywhere">
                                <p className="text-xs text-muted-foreground">
                                    {offer.kind === 'nightly'
                                        ? 'Overnight stay'
                                        : 'Day use'}{' '}
                                    · {offer.is_active ? 'Active' : 'Paused'}
                                </p>
                                <h3 className="text-base font-semibold">
                                    {offer.name}
                                </h3>
                                <p>
                                    {formatPrice(offer.price)} per{' '}
                                    {offer.kind === 'nightly'
                                        ? 'unit per night'
                                        : 'unit per day'}{' '}
                                    · Up to {offer.capacity} guests
                                </p>
                                {offer.description && (
                                    <p className="whitespace-pre-line text-muted-foreground">
                                        {offer.description}
                                    </p>
                                )}
                                {offer.bed_setup && <p>{offer.bed_setup}</p>}
                                {offer.area_sqm && <p>{offer.area_sqm} m²</p>}
                                {offer.amenities && (
                                    <p className="whitespace-pre-line">
                                        {offer.amenities}
                                    </p>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
                {offers.last_page > 1 && (
                    <Pager
                        data={offers}
                        label="Bookable offer pages"
                        preserveScroll
                    />
                )}
            </Panel>
            <Panel title="Services and Amenities">
                {services.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        No services have been added to your public profile yet.
                    </p>
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2">
                        {services.map((service, index) => (
                            <li
                                key={index}
                                className="space-y-1 rounded-lg border p-4 text-sm wrap-anywhere"
                            >
                                <h3 className="font-semibold">
                                    {service.name}
                                </h3>
                                {service.price != null && (
                                    <p>{formatPrice(String(service.price))}</p>
                                )}
                                {service.description && (
                                    <p className="whitespace-pre-line text-muted-foreground">
                                        {service.description}
                                    </p>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>
        </>
    );
}

export default function CatalogIndex({
    kind,
    search,
    listings,
    enterpriseCatalog,
}: CatalogIndexProps & { enterpriseCatalog: EnterpriseCatalog | null }) {
    const form = useForm({ search });
    const { tenancy } = usePage().props;
    const propertyReview =
        kind === 'enterprise' && tenancy.canManageEnterpriseOffers;
    return (
        <RegistryPage
            title={
                kind === 'attraction'
                    ? 'Tourism Spots'
                    : propertyReview
                      ? 'Property Listings and LGU Review'
                      : 'Enterprise Catalog'
            }
            description={
                enterpriseCatalog
                    ? 'Browse your rooms and services and track your property listing’s LGU review.'
                    : 'Manage your organization’s drafts and review their publication status.'
            }
        >
            {propertyReview && (
                <div>
                    <Button asChild variant="outline">
                        <Link href={manageOffers()}>
                            Back to Rooms & Reservations
                        </Link>
                    </Button>
                </div>
            )}
            {enterpriseCatalog && (
                <EnterpriseOfferings {...enterpriseCatalog} />
            )}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <form
                    className="flex items-end gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.get(index(kind).url, { preserveState: true });
                    }}
                >
                    <Field
                        id="catalog-search"
                        label="Search Your Listings"
                        value={form.data.search}
                        onChange={(e) => form.setData('search', e.target.value)}
                    />
                    <Button variant="outline" disabled={form.processing}>
                        Search
                    </Button>
                </form>
                <div className="flex flex-wrap gap-2">
                    {kind === 'attraction' &&
                        tenancy.canViewEnterpriseArrivals && (
                            <Button asChild variant="outline">
                                <Link href={capacityPlanning()}>
                                    Capacity Planning
                                </Link>
                            </Button>
                        )}
                    <Button asChild>
                        <Link href={create(kind)}>
                            {kind === 'attraction'
                                ? 'Add Tourism Spot'
                                : 'Add Enterprise Listing'}
                        </Link>
                    </Button>
                </div>
            </div>
            <Panel
                title={
                    enterpriseCatalog
                        ? 'Property Listings and LGU Review'
                        : 'Your Listings'
                }
            >
                {kind === 'attraction' ? (
                    listings.data.length > 0 && (
                        <TourismSpotsTable listings={listings} />
                    )
                ) : (
                    <ul className="divide-y">
                        {listings.data.map((row) => (
                            <li
                                key={row.id}
                                className="flex flex-wrap justify-between gap-3 py-4"
                            >
                                <Link
                                    className="font-medium underline"
                                    href={show(row.id)}
                                >
                                    {row.latest_revision?.title}
                                </Link>
                                <span className="text-sm text-muted-foreground">
                                    Revision {row.latest_revision?.version} ·{' '}
                                    {row.published_revision_id ===
                                    row.latest_revision?.id ? (
                                        'Published'
                                    ) : (
                                        <>
                                            {formatUiLabel(
                                                row.latest_revision?.status ??
                                                    '',
                                            )}{' '}
                                            ·{' '}
                                            {row.published_revision_id
                                                ? 'Published Version Available'
                                                : 'Not Published'}
                                        </>
                                    )}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
                {!listings.data.length && (
                    <p>
                        {search
                            ? 'No listings match your search.'
                            : 'No listings yet. Create a draft to get started.'}
                    </p>
                )}
                <Pager data={listings} />
            </Panel>
        </RegistryPage>
    );
}
