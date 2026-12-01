import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { CircleMarker, LatLng, LeafletMouseEvent, Map } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair } from 'lucide-react';
import { Field } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import type { LguMapLocation } from '@/types/catalog';

type Coordinates = { latitude: string; longitude: string };

export type LguLocationPickerProps = Coordinates & {
    lgu?: LguMapLocation | null;
    idPrefix?: string;
    errors: Partial<Coordinates>;
    onChange: (coordinates: Coordinates) => void;
};

export default function LguLocationPicker({
    lgu,
    idPrefix = 'listing',
    latitude,
    longitude,
    errors,
    onChange,
}: LguLocationPickerProps) {
    const container = useRef<HTMLDivElement>(null);
    const [view, setView] = useState<{
        map: Map;
        pin: CircleMarker;
        reset: () => void;
    } | null>(null);
    const [mapError, setMapError] = useState(false);
    const [tileError, setTileError] = useState(false);
    const boundary = lgu?.boundary;
    const lguName = lgu
        ? `${lgu.name}, ${lgu.province}`
        : 'Negros Island Region';

    function selectPoint(point: LatLng) {
        const { lat, lng } = point.wrap();
        onChange({ latitude: lat.toFixed(7), longitude: lng.toFixed(7) });
    }

    const selectOnClick = useEffectEvent(({ latlng }: LeafletMouseEvent) => {
        selectPoint(latlng);
    });

    useEffect(() => {
        const element = container.current;

        if (!element) return;

        let disposed = false;
        let map: Map | undefined;
        let observer: ResizeObserver | undefined;

        void import('leaflet')
            .then((leaflet) => {
                if (disposed) return;

                const instance = leaflet.map(element, {
                    scrollWheelZoom: false,
                    doubleClickZoom: false,
                });
                map = instance;
                const outline = boundary
                    ? leaflet
                          .geoJSON(boundary, {
                              interactive: false,
                              style: {
                                  color: '#0f766e',
                                  weight: 3,
                                  fillOpacity: 0.1,
                              },
                          })
                          .addTo(instance)
                    : null;
                const bounds = outline?.getBounds();
                const reset = () => {
                    if (bounds?.isValid()) {
                        instance.fitBounds(bounds, {
                            padding: [24, 24],
                            maxZoom: 14,
                        });
                    } else {
                        instance.setView([10.05, 123.05], 8);
                    }
                };
                reset();

                let hasTiles = false;
                leaflet
                    .tileLayer(
                        'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                        {
                            maxZoom: 19,
                            referrerPolicy: 'strict-origin',
                            attribution:
                                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                        },
                    )
                    .on('tileerror', () => {
                        if (!hasTiles) setTileError(true);
                    })
                    .on('tileload', () => {
                        if (!hasTiles) {
                            hasTiles = true;
                            setTileError(false);
                        }
                    })
                    .addTo(instance);

                const pin = leaflet.circleMarker([0, 0], {
                    radius: 8,
                    color: '#fff',
                    weight: 3,
                    fillColor: '#dc2626',
                    fillOpacity: 1,
                    interactive: false,
                });
                instance.on('click', selectOnClick);
                observer = new ResizeObserver(() =>
                    instance.invalidateSize({ pan: false }),
                );
                observer.observe(element);
                setView({ map: instance, pin, reset });
                setMapError(false);
            })
            .catch(() => {
                if (!disposed) setMapError(true);
            });

        return () => {
            disposed = true;
            observer?.disconnect();
            map?.remove();
        };
    }, [boundary]);

    useEffect(() => {
        if (!view) return;

        if (latitude && longitude) {
            view.pin
                .setLatLng([Number(latitude), Number(longitude)])
                .addTo(view.map);
        } else {
            view.pin.remove();
        }
    }, [view, latitude, longitude]);

    return (
        <fieldset className="min-w-0 space-y-3 rounded-lg border p-4">
            <legend className="px-1 font-medium">Map Location</legend>
            <div>
                <p className="text-sm font-medium">{lguName}</p>
                <p
                    id={`${idPrefix}-map-help`}
                    className="text-sm text-muted-foreground"
                >
                    Click or tap the map to place the pin. You can also pan the
                    map and choose Use map center.
                </p>
            </div>
            <div className="relative isolate overflow-hidden rounded-md border bg-muted">
                <div
                    ref={container}
                    role="region"
                    aria-label={`Location Map For ${lguName}`}
                    aria-describedby={`${idPrefix}-map-help`}
                    className="h-72 w-full sm:h-96"
                />
                {view && !mapError && (
                    <Crosshair
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-1/2 z-[450] size-5 -translate-x-1/2 -translate-y-1/2 text-slate-900 drop-shadow-[0_0_2px_white]"
                    />
                )}
            </div>
            {mapError || tileError ? (
                <p role="status" className="text-sm text-destructive">
                    {mapError
                        ? 'The location map could not load.'
                        : 'Street map tiles could not load.'}
                </p>
            ) : null}
            {!boundary && (
                <p className="text-sm text-muted-foreground">
                    The map opens at the regional view when the LGU outline is
                    unavailable.
                </p>
            )}
            {boundary && (
                <p className="text-xs text-muted-foreground">
                    Simplified LGU outline from{' '}
                    <a
                        className="underline"
                        href="https://data.humdata.org/dataset/cod-ab-phl"
                        target="_blank"
                        rel="noreferrer"
                    >
                        NAMRIA And PSA Via OCHA
                    </a>
                    .
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!view || mapError}
                    onClick={() => view && selectPoint(view.map.getCenter())}
                >
                    Use Map Center
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!view || mapError}
                    onClick={() => view?.reset()}
                >
                    Reset Map View
                </Button>
                {(latitude || longitude) && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                            onChange({ latitude: '', longitude: '' })
                        }
                    >
                        Clear Pin
                    </Button>
                )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    id={`${idPrefix}-latitude`}
                    label="Latitude"
                    readOnly
                    value={latitude}
                    error={errors.latitude}
                />
                <Field
                    id={`${idPrefix}-longitude`}
                    label="Longitude"
                    readOnly
                    value={longitude}
                    error={errors.longitude}
                />
            </div>
        </fieldset>
    );
}
