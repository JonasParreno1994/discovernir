import { useEffect, useState } from 'react';
import LguLocationPicker, {
    type LguLocationPickerProps,
} from '@/components/lgu-location-picker';
import { Button } from '@/components/ui/button';
import { location } from '@/routes/enterprise';
import type { LguMapLocation } from '@/types/catalog';

export default function EnterpriseLocationPicker({
    lguId,
    ...pin
}: Pick<
    LguLocationPickerProps,
    'latitude' | 'longitude' | 'errors' | 'onChange'
> & {
    lguId: number;
}) {
    const [mapLocation, setMapLocation] = useState<LguMapLocation | null>(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const request = new AbortController();
        void fetch(location(lguId).url, {
            headers: { Accept: 'application/json' },
            signal: request.signal,
        })
            .then(async (response) => {
                if (!response.ok)
                    throw new Error('Could not load map location.');
                return (await response.json()) as LguMapLocation;
            })
            .then((result) => {
                if (!request.signal.aborted) setMapLocation(result);
            })
            .catch(() => {
                if (!request.signal.aborted) setFailed(true);
            });

        return () => request.abort();
    }, [lguId, attempt]);

    if (mapLocation) {
        return (
            <LguLocationPicker
                {...pin}
                lgu={mapLocation}
                idPrefix="enterprise-location"
            />
        );
    }

    if (failed) {
        return (
            <div className="flex flex-wrap items-center gap-3">
                <p role="status" className="text-sm text-destructive">
                    Could not load the map for this city or municipality.
                </p>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        setFailed(false);
                        setAttempt((previous) => previous + 1);
                    }}
                >
                    Retry Map
                </Button>
            </div>
        );
    }

    return (
        <p role="status" className="text-sm text-muted-foreground">
            Loading Location Map…
        </p>
    );
}
