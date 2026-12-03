import { router, usePage } from '@inertiajs/react';
import {
    EmptyState,
    ErrorList,
    Pager,
    Panel,
    RegistryPage,
    StatusBadge,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import PublicLayout from '@/layouts/public-layout';
import { formatUiLabel } from '@/lib/utils';
import { index } from '@/routes/tourist';
import { cancel } from '@/routes/tourist/reservations';
import { formatPrice, type Reservation } from '@/types/reservations';
import type { Paginated } from '@/types/tenancy';

export default function TouristReservations({
    reservations,
    today,
}: {
    reservations: Paginated<Reservation & { business: string }>;
    today: string;
}) {
    const { errors } = usePage().props;
    return (
        <PublicLayout>
            <RegistryPage
                title="My Reservations"
                back={{ href: index().url, label: 'My Tourist Account' }}
            >
                <Panel title="Reservation History">
                    <ErrorList errors={errors} />
                    {!reservations.data.length && (
                        <EmptyState>You have no reservations yet.</EmptyState>
                    )}
                    <ul className="divide-y">
                        {reservations.data.map((reservation) => (
                            <li
                                key={reservation.reference}
                                className="space-y-2 py-4"
                            >
                                <p className="flex flex-wrap items-center gap-2 font-semibold">
                                    {reservation.offer_name}
                                    <StatusBadge status={reservation.status}>
                                        {formatUiLabel(reservation.status)}
                                    </StatusBadge>
                                </p>
                                <p>{reservation.business}</p>
                                <p className="text-sm">
                                    {reservation.starts_on}
                                    {reservation.offer_kind === 'nightly' &&
                                        ` to ${reservation.ends_on}`}{' '}
                                    · {reservation.guests} guests ·{' '}
                                    {reservation.units} units ·{' '}
                                    {formatPrice(reservation.total)}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    {reservation.reference}
                                </p>
                                {(reservation.status === 'pending' ||
                                    (reservation.status === 'confirmed' &&
                                        reservation.starts_on > today)) && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            router.patch(
                                                cancel(reservation.reference)
                                                    .url,
                                                {},
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        Cancel Reservation
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                    {reservations.last_page > 1 && (
                        <Pager data={reservations} />
                    )}
                </Panel>
            </RegistryPage>
        </PublicLayout>
    );
}
