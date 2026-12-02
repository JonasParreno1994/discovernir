import { Link, router, useForm, usePage } from '@inertiajs/react';
import { Bell, Eye, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
    ErrorList,
    Field,
    Pager,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useFallbackPoll } from '@/hooks/use-fallback-poll';
import { formatUiLabel } from '@/lib/utils';
import { index as propertyListings } from '@/routes/catalog';
import {
    decide,
    destroy,
    index,
    saveServices,
    store,
    update,
} from '@/routes/enterprise/offers';
import {
    formatPrice,
    type ManagedOffer,
    type Reservation,
} from '@/types/reservations';
import type { Paginated } from '@/types/tenancy';
import type { EnterpriseService } from '@/types/enterprise-page';

function OfferForm({
    offer,
    photoLimit,
    onDone,
}: {
    offer?: ManagedOffer;
    photoLimit: number;
    onDone: () => void;
}) {
    const form = useForm({
        name: offer?.name ?? '',
        kind: offer?.kind ?? 'nightly',
        description: offer?.description ?? '',
        bed_setup: offer?.bed_setup ?? '',
        area_sqm: String(offer?.area_sqm ?? ''),
        amenities: offer?.amenities ?? '',
        photos: [] as File[],
        remove_photos: [] as number[],
        price: offer?.price ?? '',
        capacity: String(offer?.capacity ?? 2),
        units: String(offer?.units ?? 1),
        is_active: offer?.is_active ?? true,
    });
    const savedPhotos = offer?.photos ?? [];
    const photoCount =
        savedPhotos.length -
        form.data.remove_photos.length +
        form.data.photos.length;

    return (
        <form
            className="space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                if (offer) {
                    form.transform((data) => ({ ...data, _method: 'PATCH' }));
                    form.post(update(offer.id).url, {
                        forceFormData: true,
                        preserveScroll: true,
                        onSuccess: onDone,
                    });
                } else
                    form.post(store().url, {
                        preserveScroll: true,
                        onSuccess: onDone,
                    });
            }}
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    id="offer-name"
                    label="Offer name"
                    placeholder="Deluxe Room"
                    required
                    maxLength={120}
                    value={form.data.name}
                    onChange={(event) =>
                        form.setData('name', event.target.value)
                    }
                />
                <SelectField
                    id="offer-kind"
                    label="Reservation type"
                    value={form.data.kind}
                    onChange={(event) =>
                        form.setData(
                            'kind',
                            event.target.value === 'day_use'
                                ? 'day_use'
                                : 'nightly',
                        )
                    }
                >
                    <option value="nightly">Overnight stay</option>
                    <option value="day_use">Day use</option>
                </SelectField>
                <Field
                    id="offer-price"
                    label={
                        form.data.kind === 'nightly'
                            ? 'Price per unit per night (₱)'
                            : 'Price per unit per day (₱)'
                    }
                    required
                    type="number"
                    min={0}
                    max={99999999.99}
                    step=".01"
                    value={form.data.price}
                    onChange={(event) =>
                        form.setData('price', event.target.value)
                    }
                />
                <Field
                    id="offer-capacity"
                    label="Maximum guests per unit"
                    required
                    type="number"
                    min={1}
                    max={100}
                    value={form.data.capacity}
                    onChange={(event) =>
                        form.setData('capacity', event.target.value)
                    }
                />
                <Field
                    id="offer-units"
                    label="Units available each day"
                    required
                    type="number"
                    min={1}
                    max={1000}
                    value={form.data.units}
                    onChange={(event) =>
                        form.setData('units', event.target.value)
                    }
                />
                <Field
                    id="offer-beds"
                    label="Bed setup"
                    placeholder="1 queen bed and 1 single bed"
                    maxLength={160}
                    value={form.data.bed_setup}
                    onChange={(event) =>
                        form.setData('bed_setup', event.target.value)
                    }
                />
                <Field
                    id="offer-area"
                    label="Area (m²)"
                    type="number"
                    min={1}
                    max={10000}
                    value={form.data.area_sqm}
                    onChange={(event) =>
                        form.setData('area_sqm', event.target.value)
                    }
                />
            </div>
            <label className="grid gap-2 text-sm font-medium">
                Description
                <textarea
                    className="min-h-20 rounded-md border bg-background p-2 font-normal"
                    maxLength={2000}
                    value={form.data.description}
                    onChange={(event) =>
                        form.setData('description', event.target.value)
                    }
                />
            </label>
            <label className="grid gap-2 text-sm font-medium">
                Amenities
                <textarea
                    className="min-h-20 rounded-md border bg-background p-2 font-normal"
                    placeholder="Wi-Fi, air conditioning, private bathroom"
                    maxLength={1000}
                    value={form.data.amenities}
                    onChange={(event) =>
                        form.setData('amenities', event.target.value)
                    }
                />
            </label>
            <fieldset className="space-y-3 rounded-xl border p-4">
                <legend className="px-2 text-sm font-semibold">
                    Room or offer photos
                </legend>
                <p
                    id="offer-photo-help"
                    className="text-sm text-muted-foreground"
                >
                    Add up to {photoLimit} JPG, PNG, or WebP photos, up to 1 MB
                    each and 2400 × 1800 pixels. The first photo is used as the
                    cover.
                </p>
                {savedPhotos.length > 0 && (
                    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {savedPhotos.map((photo, index) => {
                            const removed = form.data.remove_photos.includes(
                                photo.id,
                            );
                            return (
                                <li key={photo.id} className="space-y-2">
                                    <img
                                        src={photo.url}
                                        alt={`${offer?.name} photo ${index + 1}`}
                                        className="aspect-video w-full rounded-md object-cover"
                                        loading="lazy"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        aria-label={`${removed ? 'Keep' : 'Remove'} photo ${index + 1}`}
                                        onClick={() =>
                                            form.setData(
                                                'remove_photos',
                                                removed
                                                    ? form.data.remove_photos.filter(
                                                          (id) =>
                                                              id !== photo.id,
                                                      )
                                                    : [
                                                          ...form.data
                                                              .remove_photos,
                                                          photo.id,
                                                      ],
                                            )
                                        }
                                    >
                                        {removed
                                            ? 'Keep Photo'
                                            : 'Remove Photo'}
                                    </Button>
                                </li>
                            );
                        })}
                    </ul>
                )}
                <Input
                    type="file"
                    aria-label="Upload room or offer photos"
                    aria-describedby="offer-photo-help"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={(event) =>
                        form.setData(
                            'photos',
                            Array.from(event.target.files ?? []),
                        )
                    }
                />
                {photoCount > photoLimit && (
                    <p role="alert" className="text-sm text-destructive">
                        Choose fewer photos or remove existing photos.
                    </p>
                )}
            </fieldset>
            <label className="flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    checked={form.data.is_active}
                    onChange={(event) =>
                        form.setData('is_active', event.target.checked)
                    }
                />
                Accept new requests for this offer
            </label>
            <ErrorList errors={form.errors} />
            <div className="flex gap-2">
                <Button disabled={form.processing || photoCount > photoLimit}>
                    {offer ? 'Save Changes' : 'Add Offer'}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    disabled={form.processing}
                    onClick={onDone}
                >
                    Cancel
                </Button>
            </div>
        </form>
    );
}

function ServiceForm({
    services,
    version,
    editing,
    onDone,
}: {
    services: EnterpriseService[];
    version: number;
    editing: number | 'new';
    onDone: () => void;
}) {
    const [snapshot] = useState({ services, version });
    const service = editing === 'new' ? undefined : snapshot.services[editing];
    const form = useForm({
        name: service?.name ?? '',
        price: String(service?.price ?? ''),
        description: service?.description ?? '',
    });

    function save() {
        const updated =
            editing === 'new'
                ? [...snapshot.services, form.data]
                : snapshot.services.map((existing, position) =>
                      position === editing ? form.data : existing,
                  );
        form.transform(() => ({
            version: snapshot.version,
            services: updated,
        }));
        form.patch(saveServices().url, {
            preserveScroll: true,
            onSuccess: onDone,
        });
    }

    return (
        <form
            className="space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                save();
            }}
        >
            <Field
                id="service-name"
                label="Service name"
                required
                maxLength={120}
                value={form.data.name}
                onChange={(event) => form.setData('name', event.target.value)}
            />
            <Field
                id="service-price"
                label="Rate (PHP, optional)"
                type="number"
                min={0}
                max={99999999.99}
                step="0.01"
                value={form.data.price}
                onChange={(event) => form.setData('price', event.target.value)}
            />
            <label className="grid gap-2 text-sm font-medium">
                Description
                <textarea
                    className="min-h-24 rounded-md border bg-background p-2 font-normal"
                    maxLength={600}
                    value={form.data.description}
                    onChange={(event) =>
                        form.setData('description', event.target.value)
                    }
                />
            </label>
            <ErrorList errors={form.errors} />
            <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={form.processing}>
                    {service ? 'Save Changes' : 'Add Service'}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    disabled={form.processing}
                    onClick={onDone}
                >
                    Cancel
                </Button>
            </div>
        </form>
    );
}

function ItemActions({
    name,
    view,
    edit,
    remove,
}: {
    name: string;
    view: () => void;
    edit: () => void;
    remove: () => void;
}) {
    return (
        <div className="flex flex-wrap gap-2">
            <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`View ${name}`}
                onClick={view}
            >
                <Eye aria-hidden="true" /> View
            </Button>
            <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Edit ${name}`}
                onClick={edit}
            >
                <Pencil aria-hidden="true" /> Edit
            </Button>
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                aria-label={`Delete ${name}`}
                onClick={remove}
            >
                <Trash2 aria-hidden="true" /> Delete
            </Button>
        </div>
    );
}

type DeleteTarget =
    | { name: string; offerId: number }
    | { name: string; version: number; remaining: EnterpriseService[] };

function DeleteItemDialog({
    target,
    onClose,
}: {
    target: DeleteTarget;
    onClose: () => void;
}) {
    const form = useForm({});
    const offer = 'offerId' in target;

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !form.processing) onClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {offer ? 'Delete room or offer?' : 'Delete service?'}
                    </DialogTitle>
                    <DialogDescription>
                        “{target.name}” will be removed from your catalog and
                        public profile.
                    </DialogDescription>
                </DialogHeader>
                <ErrorList errors={form.errors} />
                <div className="flex flex-wrap justify-end gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={form.processing}
                        onClick={onClose}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={form.processing}
                        onClick={() => {
                            const options = {
                                preserveScroll: true,
                                onSuccess: onClose,
                            };
                            if (offer) {
                                form.delete(
                                    destroy(target.offerId).url,
                                    options,
                                );
                            } else {
                                form.transform(() => ({
                                    version: target.version,
                                    services: target.remaining,
                                }));
                                form.patch(saveServices().url, options);
                            }
                        }}
                    >
                        <Trash2 aria-hidden="true" /> Delete
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function ItemDetails({
    item,
    onClose,
}: {
    item: ManagedOffer | EnterpriseService;
    onClose: () => void;
}) {
    const offer = 'kind' in item ? item : null;
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                <DialogHeader className="pr-5">
                    <DialogTitle className="wrap-anywhere">
                        {item.name}
                    </DialogTitle>
                    <DialogDescription>
                        {offer
                            ? offer.kind === 'nightly'
                                ? 'Overnight stay'
                                : 'Day-use offer'
                            : 'Service details'}
                    </DialogDescription>
                </DialogHeader>
                {!!offer?.photos.length && (
                    <div className="grid grid-cols-2 gap-2">
                        {offer.photos.map((photo, index) => (
                            <img
                                key={photo.id}
                                src={photo.url}
                                alt={`${item.name} photo ${index + 1}`}
                                className="aspect-video w-full rounded-md object-cover first:col-span-2"
                            />
                        ))}
                    </div>
                )}
                <dl className="grid grid-cols-2 gap-3 text-sm wrap-anywhere">
                    <div>
                        <dt className="text-muted-foreground">Rate</dt>
                        <dd>
                            {item.price == null
                                ? 'No rate set'
                                : formatPrice(String(item.price))}
                            {offer &&
                                (offer.kind === 'nightly'
                                    ? ' per night'
                                    : ' per day')}
                        </dd>
                    </div>
                    {offer && (
                        <>
                            <div>
                                <dt className="text-muted-foreground">
                                    Status
                                </dt>
                                <dd>{offer.is_active ? 'Active' : 'Paused'}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">
                                    Capacity per unit
                                </dt>
                                <dd>{offer.capacity} guests</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Units</dt>
                                <dd>{offer.units}</dd>
                            </div>
                            {offer.bed_setup && (
                                <div>
                                    <dt className="text-muted-foreground">
                                        Beds
                                    </dt>
                                    <dd>{offer.bed_setup}</dd>
                                </div>
                            )}
                            {offer.area_sqm != null && (
                                <div>
                                    <dt className="text-muted-foreground">
                                        Area
                                    </dt>
                                    <dd>{offer.area_sqm} m²</dd>
                                </div>
                            )}
                        </>
                    )}
                    {item.description && (
                        <div className="col-span-2">
                            <dt className="text-muted-foreground">
                                Description
                            </dt>
                            <dd className="whitespace-pre-line">
                                {item.description}
                            </dd>
                        </div>
                    )}
                    {offer?.amenities && (
                        <div className="col-span-2">
                            <dt className="text-muted-foreground">Amenities</dt>
                            <dd className="whitespace-pre-line">
                                {offer.amenities}
                            </dd>
                        </div>
                    )}
                </dl>
            </DialogContent>
        </Dialog>
    );
}

const sections = [
    { key: 'rooms', label: 'Rooms' },
    { key: 'services', label: 'Services' },
    { key: 'reservations', label: 'Reservations' },
] as const;

export default function EnterpriseOffers({
    section,
    offers,
    reservations,
    photoLimit,
    services,
    serviceVersion,
    publicUrl,
    pendingReservations,
}: {
    section: (typeof sections)[number]['key'];
    offers: Paginated<ManagedOffer> | null;
    reservations: Paginated<Reservation & { guest: string | null }> | null;
    photoLimit: number;
    services: EnterpriseService[];
    serviceVersion: number;
    publicUrl: string;
    pendingReservations: number;
}) {
    const [editing, setEditing] = useState<number | 'new' | null>(null);
    const [serviceEditing, setServiceEditing] = useState<number | 'new' | null>(
        null,
    );
    const [processing, setProcessing] = useState<string | null>(null);
    const [viewing, setViewing] = useState<
        ManagedOffer | EnterpriseService | null
    >(null);
    const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
    const { errors } = usePage().props;
    const selected = offers?.data.find((offer) => offer.id === editing);
    // Reservation props update live over Reverb; poll only while that is unavailable.
    useFallbackPoll(30_000, () => ({
        only:
            section === 'reservations'
                ? ['pendingReservations', 'reservations']
                : ['pendingReservations'],
    }));

    function change(reservation: Reservation, status: Reservation['status']) {
        setProcessing(reservation.reference);
        router.patch(
            decide(reservation.reference).url,
            { status },
            { preserveScroll: true, onFinish: () => setProcessing(null) },
        );
    }

    return (
        <RegistryPage
            title={
                sections.find((item) => item.key === section)?.label ??
                'Enterprise Management'
            }
        >
            <nav
                aria-label="Enterprise management"
                className="flex flex-wrap gap-2 border-b pb-3"
            >
                {sections.map((item) => (
                    <Button
                        key={item.key}
                        variant={item.key === section ? 'default' : 'outline'}
                        asChild
                    >
                        <Link
                            href={index({
                                query:
                                    item.key === 'rooms'
                                        ? {}
                                        : { section: item.key },
                            })}
                            aria-current={
                                item.key === section ? 'page' : undefined
                            }
                        >
                            {item.label}
                            {item.key === 'reservations' &&
                                pendingReservations > 0 && (
                                    <>
                                        <span
                                            aria-hidden="true"
                                            className="inline-flex items-center gap-1 rounded-full bg-red-700 px-2 py-0.5 text-xs font-semibold text-white tabular-nums"
                                        >
                                            <Bell />
                                            {pendingReservations}
                                        </span>
                                        <span className="sr-only">
                                            {pendingReservations}{' '}
                                            {pendingReservations === 1
                                                ? 'request'
                                                : 'requests'}{' '}
                                            awaiting review
                                        </span>
                                    </>
                                )}
                        </Link>
                    </Button>
                ))}
            </nav>
            {offers && (
                <Dialog
                    open={editing !== null}
                    onOpenChange={(open) => setEditing(open ? 'new' : null)}
                >
                    <div className="flex flex-wrap gap-2">
                        <DialogTrigger asChild>
                            <Button>Add Room or Offer</Button>
                        </DialogTrigger>
                        <Button variant="outline" asChild>
                            <a
                                href={publicUrl}
                                target="_blank"
                                rel="noreferrer"
                            >
                                View Public Rooms
                            </a>
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={propertyListings('enterprise')}>
                                Property Listing & LGU Review
                            </Link>
                        </Button>
                    </div>
                    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
                        <DialogHeader>
                            <DialogTitle>
                                {selected
                                    ? 'Edit Room or Offer'
                                    : 'Add Room or Offer'}
                            </DialogTitle>
                            <DialogDescription>
                                Set the rate, capacity, details, and photos for
                                this offer.
                            </DialogDescription>
                        </DialogHeader>
                        <OfferForm
                            key={selected?.id ?? 'new'}
                            offer={selected}
                            photoLimit={photoLimit}
                            onDone={() => setEditing(null)}
                        />
                    </DialogContent>
                    <Panel title="Rooms and Day-use Offers">
                        {!offers.data.length && (
                            <p className="text-sm text-muted-foreground">
                                Add your first offer above.
                            </p>
                        )}
                        <ul className="divide-y">
                            {offers.data.map((offer) => (
                                <li
                                    key={offer.id}
                                    className="flex flex-wrap items-start justify-between gap-3 py-3"
                                >
                                    <div className="flex items-start gap-3">
                                        {offer.photos[0] && (
                                            <img
                                                src={offer.photos[0].url}
                                                alt=""
                                                loading="lazy"
                                                className="aspect-video w-24 rounded-md object-cover"
                                            />
                                        )}
                                        <div className="min-w-0 space-y-1 wrap-anywhere">
                                            <p className="font-medium">
                                                {offer.name}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                {formatPrice(offer.price)} per{' '}
                                                {offer.kind === 'nightly'
                                                    ? 'night'
                                                    : 'day'}{' '}
                                                · {offer.units} units ·{' '}
                                                {offer.is_active
                                                    ? 'Active'
                                                    : 'Paused'}{' '}
                                                · Up to {offer.capacity} guests
                                                per unit
                                            </p>
                                            {offer.description && (
                                                <p className="text-sm whitespace-pre-line">
                                                    {offer.description}
                                                </p>
                                            )}
                                            {(offer.bed_setup ||
                                                offer.area_sqm) && (
                                                <p className="text-sm text-muted-foreground">
                                                    {[
                                                        offer.bed_setup,
                                                        offer.area_sqm
                                                            ? `${offer.area_sqm} m²`
                                                            : null,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </p>
                                            )}
                                            {offer.amenities && (
                                                <p className="text-sm whitespace-pre-line text-muted-foreground">
                                                    {offer.amenities}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <ItemActions
                                        name={offer.name}
                                        view={() => setViewing(offer)}
                                        edit={() => setEditing(offer.id)}
                                        remove={() =>
                                            setDeleting({
                                                name: offer.name,
                                                offerId: offer.id,
                                            })
                                        }
                                    />
                                </li>
                            ))}
                        </ul>
                        {offers.last_page > 1 && <Pager data={offers} />}
                    </Panel>
                </Dialog>
            )}
            {section === 'services' && (
                <Dialog
                    open={serviceEditing !== null}
                    onOpenChange={(open) =>
                        setServiceEditing(open ? 'new' : null)
                    }
                >
                    <div>
                        <DialogTrigger asChild>
                            <Button disabled={services.length >= 20}>
                                Add Service
                            </Button>
                        </DialogTrigger>
                    </div>
                    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>
                                {serviceEditing === 'new'
                                    ? 'Add Service'
                                    : 'Edit Service'}
                            </DialogTitle>
                            <DialogDescription>
                                Enter the service name, description, and
                                optional rate.
                            </DialogDescription>
                        </DialogHeader>
                        {serviceEditing !== null && (
                            <ServiceForm
                                key={serviceEditing}
                                services={services}
                                version={serviceVersion}
                                editing={serviceEditing}
                                onDone={() => setServiceEditing(null)}
                            />
                        )}
                    </DialogContent>
                    <Panel title="Services and Amenities">
                        {services.length ? (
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
                                            <p>
                                                {formatPrice(
                                                    String(service.price),
                                                )}
                                            </p>
                                        )}
                                        {service.description && (
                                            <p className="whitespace-pre-line text-muted-foreground">
                                                {service.description}
                                            </p>
                                        )}
                                        <ItemActions
                                            name={service.name}
                                            view={() => setViewing(service)}
                                            edit={() =>
                                                setServiceEditing(index)
                                            }
                                            remove={() =>
                                                setDeleting({
                                                    name: service.name,
                                                    version: serviceVersion,
                                                    remaining: services.filter(
                                                        (_, position) =>
                                                            position !== index,
                                                    ),
                                                })
                                            }
                                        />
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                No services have been added yet.
                            </p>
                        )}
                    </Panel>
                </Dialog>
            )}
            {viewing && (
                <ItemDetails item={viewing} onClose={() => setViewing(null)} />
            )}
            {deleting && (
                <DeleteItemDialog
                    target={deleting}
                    onClose={() => setDeleting(null)}
                />
            )}
            {reservations && (
                <Panel title="Guest Reservations">
                    <ErrorList errors={errors} />
                    {!reservations.data.length && (
                        <p className="text-sm text-muted-foreground">
                            No reservation requests yet.
                        </p>
                    )}
                    <ul className="divide-y">
                        {reservations.data.map((reservation) => (
                            <li
                                className="space-y-2 py-4"
                                key={reservation.reference}
                            >
                                <p className="font-medium">
                                    {reservation.offer_name} ·{' '}
                                    {formatUiLabel(reservation.status)}
                                </p>
                                <p className="text-sm">
                                    {reservation.guest ??
                                        'Closed tourist account'}{' '}
                                    · {reservation.guests} guests ·{' '}
                                    {reservation.units} units ·{' '}
                                    {formatPrice(reservation.total)}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    {reservation.starts_on}
                                    {reservation.offer_kind === 'nightly' &&
                                        ` to ${reservation.ends_on}`}{' '}
                                    · {reservation.reference}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {reservation.status === 'pending' && (
                                        <>
                                            <Button
                                                size="sm"
                                                disabled={processing !== null}
                                                onClick={() =>
                                                    change(
                                                        reservation,
                                                        'confirmed',
                                                    )
                                                }
                                            >
                                                Confirm
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                disabled={processing !== null}
                                                onClick={() =>
                                                    change(
                                                        reservation,
                                                        'declined',
                                                    )
                                                }
                                            >
                                                Decline
                                            </Button>
                                        </>
                                    )}
                                    {reservation.status === 'confirmed' && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={processing !== null}
                                            onClick={() =>
                                                change(reservation, 'cancelled')
                                            }
                                        >
                                            Cancel Reservation
                                        </Button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                    {reservations.last_page > 1 && (
                        <Pager data={reservations} />
                    )}
                </Panel>
            )}
        </RegistryPage>
    );
}
