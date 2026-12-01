import { Link, router, usePage } from '@inertiajs/react';
import {
    ErrorList,
    Panel,
    Pager,
    RegistryPage,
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
            <RegistryPage title="My Reservations">
                <Link className="text-sm underline" href={index()}>
                    Back To My Tourist Account
                </Link>
                <Panel title="Reservation History">
                    <ErrorList errors={errors} />
                    {!reservations.data.length && (
                        <p className="text-sm text-muted-foreground">
                            You have no reservations yet.
                        </p>
                    )}
                    <ul className="divide-y">
                        {reservations.data.map((reservation) => (
                            <li
                                key={reservation.reference}
                                className="space-y-2 py-4"
                            >
                                <p className="font-semibold">
                                    {reservation.offer_name} ·{' '}
                                    {formatUiLabel(reservation.status)}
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
