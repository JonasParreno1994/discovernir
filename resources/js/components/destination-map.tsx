import type {
    LayerGroup,
    LocationEvent,
    Map as LeafletMap,
    Marker,
    Polyline,
} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
    Crosshair,
    Layers,
    LocateFixed,
    Maximize,
    Minimize,
    Minus,
    Plus,
} from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { business, destination } from '@/routes/tourism';
import type { Destination } from '@/types/public-tourism';

// Rounded outward from the Negros and Siquijor LGU boundaries in the registry.
const regionBounds: [[number, number], [number, number]] = [
    [9.03, 122.36],
    [11.05, 123.71],
];

type MapFocus = { id: number };

const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const imageryAttribution =
    '<a href="https://goto.arcgisonline.com/maps/World_Imagery">Esri, Vantor, Earthstar Geographics, and the GIS User Community</a>';
const streetAttribution =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
// One tile over Bacolod and Guimaras for the layer switch preview.
const layerPreview = {
    satellite: `${esri}/World_Imagery/MapServer/tile/9/241/430`,
    street: 'https://tile.openstreetmap.org/9/430/241.png',
};
// Above the LGU borders, below the pins.
const labelsPane = 'labels';
const ocean = '#0e2a47';
const controlButton =
    'grid size-11 place-items-center bg-white text-stone-700 transition-colors hover:bg-stone-50 hover:text-brand-900 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:pointer-events-none disabled:text-stone-400 [&_svg]:size-5';
const floatingButton = cn(
    controlButton,
    'rounded-lg shadow-md ring-1 ring-black/10',
);

function fitRegion(instance: LeafletMap) {
    instance.fitBounds(regionBounds, {
        padding: [26, 26],
        animate: false,
    });
}

/** Decodes the generated LGU outlines into Leaflet line rings. */
function decodeOutlines(
    outlines: Record<string, string>,
    precision: number,
): [number, number][][] {
    return Object.values(outlines).flatMap((outline) =>
        outline.split(',').map((ring) => {
            const steps = ring.split(' ').map(Number);
            const points: [number, number][] = [];
            let longitude = 0;
            let latitude = 0;
            for (let index = 0; index < steps.length; index += 2) {
                longitude += steps[index];
                latitude += steps[index + 1];
                points.push([latitude / precision, longitude / precision]);
            }
            return points;
        }),
    );
}

function createDestinationPopup(place: Destination) {
    const popup = document.createElement('article');
    popup.className =
        'w-[min(16.5rem,calc(100cqw-2rem))] max-w-full bg-white font-sans';

    const photo = place.photos[0];
    if (photo) {
        const cover = document.createElement('figure');
        cover.className = 'relative';
        const image = document.createElement('img');
        image.className = 'block h-27 w-full bg-brand-50 object-cover';
        image.alt = photo.alt_text || '';
        image.addEventListener(
            'error',
            () => {
                cover.hidden = true;
            },
            { once: true },
        );
        image.src = photo.url;
        cover.append(image);

        const credit = photo.credit || (photo.source_url ? 'Photo Source' : '');
        if (credit || photo.license) {
            const caption = document.createElement('figcaption');
            caption.className =
                'absolute inset-x-0 bottom-0 bg-black/65 px-3 py-1 text-xs wrap-anywhere text-white';
            if (photo.source_url) {
                const source = document.createElement('a');
                source.href = photo.source_url;
                source.className =
                    'destination-map-popup-source underline underline-offset-2';
                source.textContent = credit;
                caption.append(source);
            } else {
                caption.append(credit);
            }
            if (photo.license) {
                caption.append(credit ? ` · ${photo.license}` : photo.license);
            }
            cover.append(caption);
        }
        popup.append(cover);
    }

    const enterprise = place.kind === 'enterprise';
    const body = document.createElement('div');
    body.className = 'destination-map-popup-body px-4 pt-3.5 pb-4';

    const category = document.createElement('div');
    category.className = cn(
        'mb-1.5 text-xs font-semibold tracking-wide wrap-anywhere uppercase',
        enterprise ? 'text-sun-800' : 'text-brand-800',
    );
    category.textContent =
        place.category?.name ||
        (enterprise ? 'Tourism Business' : 'Attraction');

    const title = document.createElement('h3');
    title.className =
        'font-heading font-bold tracking-tight text-xl leading-tight wrap-anywhere text-brand-950';
    title.textContent = place.title;

    const location = document.createElement('div');
    location.className = 'mt-1.5 text-sm wrap-anywhere text-stone-700';
    location.textContent = place.lgu.name;

    const details = document.createElement('a');
    details.href = (enterprise ? business : destination).url(place.slug);
    details.className =
        'destination-map-popup-details mt-3.5 flex min-h-11 items-center justify-between gap-2 rounded-lg bg-sun-600 px-3 text-sm font-semibold transition-colors hover:bg-sun-700';
    details.setAttribute('aria-label', `View Details for ${place.title}`);
    const arrow = document.createElement('span');
    arrow.className = 'text-base';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';
    details.append('View Details', arrow);

    body.append(category, title, location, details);
    popup.append(body);
    return popup;
}

export default function DestinationMap({
    destinations,
    focus,
    onSelect,
    compact = false,
}: {
    destinations: Destination[];
    focus: MapFocus | null;
    onSelect?: (id: number) => void;
    compact?: boolean;
}) {
    const frame = useRef<HTMLDivElement>(null);
    const container = useRef<HTMLDivElement>(null);
    const map = useRef<LeafletMap | null>(null);
    const markers = useRef<LayerGroup | null>(null);
    const pins = useRef(new Map<number, Marker>());
    const [leaflet, setLeaflet] = useState<typeof import('leaflet') | null>(
        null,
    );
    const [failed, setFailed] = useState(false);
    const [satellite, setSatellite] = useState(true);
    const fellBack = useRef(false);
    const [borders, setBorders] = useState<Polyline | null>(null);
    const [zoomLimits, setZoomLimits] = useState({ min: false, max: false });
    const [tileStatus, setTileStatus] = useState('');
    const [expanded, setExpanded] = useState<'native' | 'window' | null>(null);
    const [locationStatus, setLocationStatus] = useState('');
    const [locating, setLocating] = useState(false);
    const select = useEffectEvent((id: number) => onSelect?.(id));

    const count = destinations.filter(
        (place) => place.latitude != null && place.longitude != null,
    ).length;

    useEffect(() => {
        const element = container.current;
        if (!element) return;

        let disposed = false;
        let resize: ResizeObserver | undefined;
        let fitted = false;
        const currentPins = pins.current;
        void import('leaflet')
            .then((library) => {
                if (disposed) return;
                const instance = library.map(element, {
                    scrollWheelZoom: false,
                    zoomControl: false,
                    zoomSnap: 0.25,
                });
                map.current = instance;
                const labels = instance.createPane(labelsPane);
                labels.style.zIndex = '450';
                labels.style.pointerEvents = 'none';
                const updateZoomLimits = () =>
                    setZoomLimits({
                        min: instance.getZoom() <= instance.getMinZoom(),
                        max: instance.getZoom() >= instance.getMaxZoom(),
                    });
                instance.on('zoomend', updateZoomLimits);
                if (element.clientWidth > 0) {
                    fitRegion(instance);
                    fitted = true;
                } else {
                    instance.setView([10.04, 123.04], 7);
                }
                markers.current = library.layerGroup().addTo(instance);
                const location = library.layerGroup().addTo(instance);
                instance.on('locationfound', (event: LocationEvent) => {
                    location.clearLayers();
                    library
                        .circle(event.latlng, {
                            radius: event.accuracy,
                            color: '#1d4ed8',
                            fillOpacity: 0.1,
                            weight: 1,
                        })
                        .addTo(location);
                    library
                        .circleMarker(event.latlng, {
                            radius: 7,
                            color: 'white',
                            fillColor: '#1d4ed8',
                            fillOpacity: 1,
                        })
                        .bindTooltip('Your Location')
                        .addTo(location);
                    instance.setView(
                        event.latlng,
                        Math.max(instance.getZoom(), 14),
                    );
                    setLocating(false);
                    setLocationStatus('Showing your location.');
                });
                instance.on('locationerror', () => {
                    setLocating(false);
                    setLocationStatus(
                        'Location is unavailable. Check your browser permissions and try again.',
                    );
                });
                resize = new ResizeObserver(() => {
                    if (!element.clientWidth) return;
                    instance.invalidateSize({ pan: false });
                    if (!fitted) {
                        fitRegion(instance);
                        fitted = true;
                    }
                    instance.eachLayer((layer) => {
                        if (layer instanceof library.Popup) layer.update();
                    });
                });
                resize.observe(element);
                setLeaflet(library);

                // The map still works without the borders.
                void import('@/lib/nir-lgu-outlines')
                    .then(({ nirLguOutlines, nirLguOutlinePrecision }) => {
                        if (disposed) return;
                        setBorders(
                            library.polyline(
                                decodeOutlines(
                                    nirLguOutlines,
                                    nirLguOutlinePrecision,
                                ),
                                {
                                    color: '#fbf1c7',
                                    weight: 1.25,
                                    opacity: 0.85,
                                    interactive: false,
                                    attribution:
                                        'LGU borders: <a href="https://data.humdata.org/dataset/cod-ab-phl">NAMRIA, PSA</a>',
                                },
                            ),
                        );
                    })
                    .catch(() => {});
            })
            .catch(() => {
                if (!disposed) setFailed(true);
            });

        return () => {
            disposed = true;
            resize?.disconnect();
            map.current?.stopLocate().remove();
            map.current = null;
            markers.current = null;
            currentPins.clear();
        };
    }, []);

    useEffect(() => {
        const instance = map.current;
        if (!leaflet || !instance) return;

        const base = satellite
            ? leaflet.tileLayer(
                  `${esri}/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
                  { maxZoom: 19, attribution: imageryAttribution },
              )
            : leaflet.tileLayer(
                  'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  {
                      maxZoom: 19,
                      referrerPolicy: 'strict-origin',
                      attribution: streetAttribution,
                  },
              );
        // Roads and place names over the imagery, like a hybrid map.
        const overlays = satellite
            ? [
                  leaflet.tileLayer(
                      `${esri}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`,
                      {
                          minZoom: 11,
                          maxZoom: 19,
                          pane: labelsPane,
                          zIndex: 1,
                          opacity: 0.8,
                      },
                  ),
                  leaflet.tileLayer(
                      `${esri}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`,
                      { maxZoom: 19, pane: labelsPane, zIndex: 2 },
                  ),
              ]
            : [];
        let loaded = false;
        let tileError = false;
        base.on('loading', () => {
            loaded = false;
            tileError = false;
        });
        base.on('tileload', () => {
            loaded = true;
        });
        base.on('tileerror', () => {
            tileError = true;
        });
        base.on('load', () => {
            if (loaded || !tileError) return;
            // Switch once to the other map; never bounce between two outages.
            if (fellBack.current) {
                setTileStatus(
                    satellite
                        ? 'Satellite tiles are unavailable. Try Street Map.'
                        : 'Street tiles are unavailable. Try Satellite.',
                );
                return;
            }
            fellBack.current = true;
            setTileStatus(
                satellite
                    ? 'Satellite tiles are unavailable. Showing the street map.'
                    : 'Street tiles are unavailable. Showing satellite imagery.',
            );
            setSatellite(!satellite);
        });
        base.addTo(instance);
        for (const overlay of overlays) overlay.addTo(instance);
        return () => {
            base.off();
            base.remove();
            for (const overlay of overlays) overlay.remove();
        };
    }, [leaflet, satellite]);

    useEffect(() => {
        const instance = map.current;
        if (!instance || !borders || !satellite) return;
        borders.addTo(instance);
        return () => {
            borders.remove();
        };
    }, [borders, satellite]);

    useEffect(() => {
        const instance = map.current;
        const layer = markers.current;
        if (!leaflet || !instance || !layer) return;

        const currentPins = pins.current;
        layer.clearLayers();
        currentPins.clear();
        for (const place of destinations) {
            if (place.latitude == null || place.longitude == null) continue;

            const pin = leaflet
                .marker([Number(place.latitude), Number(place.longitude)], {
                    title: place.title,
                    alt: place.title,
                    icon: leaflet.divIcon({
                        className: cn(
                            'rounded-full border-2 border-white shadow-[0_1px_6px_rgb(0_0_0/0.55)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
                            place.kind === 'enterprise'
                                ? 'bg-sun-500'
                                : 'bg-brand-700',
                        ),
                        iconSize: [22, 22],
                    }),
                })
                .bindPopup(() => createDestinationPopup(place), {
                    className: 'destination-map-popup',
                    // Keep the popup clear of the map controls on the right.
                    autoPanPaddingTopLeft: [16, 16],
                    autoPanPaddingBottomRight: [68, 24],
                })
                .addTo(layer);
            pin.on('popupopen', () => select(place.id));
            pin.getElement()?.setAttribute('aria-label', place.title);
            currentPins.set(place.id, pin);
        }
    }, [destinations, leaflet]);

    useEffect(() => {
        const instance = map.current;
        if (!leaflet || !instance || !focus) return;
        const pin = pins.current.get(focus.id);
        if (!pin) return;

        const animation = requestAnimationFrame(() => {
            instance.invalidateSize({ pan: false });
            instance.setView(
                pin.getLatLng(),
                Math.max(instance.getZoom(), 14),
                { animate: false },
            );
            pin.openPopup();
        });
        return () => cancelAnimationFrame(animation);
    }, [focus, leaflet]);

    useEffect(() => {
        function onFullscreenChange() {
            setExpanded((current) =>
                document.fullscreenElement === frame.current
                    ? 'native'
                    : current === 'native'
                      ? null
                      : current,
            );
        }
        function onEscape(event: KeyboardEvent) {
            if (event.key === 'Escape')
                setExpanded((current) =>
                    current === 'window' ? null : current,
                );
        }
        document.addEventListener('fullscreenchange', onFullscreenChange);
        document.addEventListener('keydown', onEscape);
        return () => {
            document.removeEventListener(
                'fullscreenchange',
                onFullscreenChange,
            );
            document.removeEventListener('keydown', onEscape);
        };
    }, []);

    async function toggleFullscreen() {
        if (expanded === 'window') {
            setExpanded(null);
            return;
        }
        if (expanded === 'native') {
            await document.exitFullscreen();
            return;
        }
        if (frame.current?.requestFullscreen) {
            try {
                await frame.current.requestFullscreen();
                return;
            } catch {
                // Embedded browsers may block fullscreen for this document.
            }
        }
        setExpanded('window');
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
            {failed && (
                <p role="status" className="text-sm text-stone-700">
                    The map is unavailable.
                    {!compact && ' You can still browse the list.'}
                </p>
            )}
            <div
                ref={frame}
                hidden={failed}
                className={cn(
                    'relative isolate min-h-0 flex-1 overflow-hidden rounded-2xl border border-stone-200 bg-stone-100',
                    expanded === 'window'
                        ? 'fixed inset-0 z-[45] rounded-none'
                        : '',
                )}
            >
                <div
                    ref={container}
                    role="region"
                    aria-label="Map of results"
                    className="destination-map [container-type:size] absolute inset-0 z-0"
                    style={satellite ? { backgroundColor: ocean } : undefined}
                />
                <button
                    type="button"
                    className={cn(
                        floatingButton,
                        'absolute top-3 right-3 z-10',
                    )}
                    aria-label={expanded ? 'Exit Fullscreen' : 'Fullscreen'}
                    title={expanded ? 'Exit Fullscreen' : 'Fullscreen'}
                    onClick={() => void toggleFullscreen()}
                >
                    {expanded ? (
                        <Minimize aria-hidden="true" />
                    ) : (
                        <Maximize aria-hidden="true" />
                    )}
                </button>
                <button
                    type="button"
                    className="group absolute bottom-11 left-3 z-10 size-20 overflow-hidden rounded-xl border-2 border-white bg-stone-300 shadow-lg ring-1 ring-black/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:pointer-events-none sm:bottom-8"
                    aria-label={satellite ? 'Street Map' : 'Satellite'}
                    title={satellite ? 'Street Map' : 'Satellite'}
                    disabled={!leaflet}
                    onClick={() => {
                        setTileStatus('');
                        setSatellite(!satellite);
                    }}
                >
                    <img
                        src={
                            satellite
                                ? layerPreview.street
                                : layerPreview.satellite
                        }
                        alt=""
                        referrerPolicy="strict-origin"
                        className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-110"
                    />
                    <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-linear-to-t from-black/80 to-transparent px-1 pt-5 pb-1.5 text-xs leading-none font-semibold text-white">
                        <Layers aria-hidden="true" className="size-3.5" />
                        {satellite ? 'Map' : 'Satellite'}
                    </span>
                </button>
                <div
                    role="group"
                    aria-label="Map controls"
                    className="absolute right-3 bottom-11 z-10 flex flex-col items-end gap-2 sm:bottom-8"
                >
                    <button
                        type="button"
                        className={floatingButton}
                        aria-label="Recenter"
                        title="Recenter"
                        disabled={!leaflet}
                        onClick={() => {
                            const instance = map.current;
                            if (!instance) return;
                            instance.closePopup();
                            fitRegion(instance);
                        }}
                    >
                        <Crosshair aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        className={floatingButton}
                        aria-label="My Location"
                        title="My Location"
                        disabled={!leaflet || locating}
                        onClick={() => {
                            if (!map.current) return;
                            setLocating(true);
                            setLocationStatus('Finding your location…');
                            map.current.locate({ timeout: 10000 });
                        }}
                    >
                        <LocateFixed aria-hidden="true" />
                    </button>
                    <div
                        role="group"
                        aria-label="Zoom"
                        className="flex flex-col overflow-hidden rounded-lg shadow-md ring-1 ring-black/10"
                    >
                        <button
                            type="button"
                            className={controlButton}
                            aria-label="Zoom In"
                            title="Zoom In"
                            disabled={!leaflet || zoomLimits.max}
                            onClick={() => map.current?.zoomIn()}
                        >
                            <Plus aria-hidden="true" />
                        </button>
                        <span
                            aria-hidden="true"
                            className="h-px bg-stone-200"
                        />
                        <button
                            type="button"
                            className={controlButton}
                            aria-label="Zoom Out"
                            title="Zoom Out"
                            disabled={!leaflet || zoomLimits.min}
                            onClick={() => map.current?.zoomOut()}
                        >
                            <Minus aria-hidden="true" />
                        </button>
                    </div>
                </div>
                <p
                    role="status"
                    className={cn(
                        'absolute top-3 right-17 left-3 z-10 w-fit rounded-md bg-white px-3 py-1.5 text-sm text-stone-700 shadow-sm',
                        !locationStatus && 'sr-only',
                    )}
                >
                    {locationStatus}
                </p>
            </div>
            {tileStatus && (
                <p role="status" className="text-sm text-stone-700">
                    {tileStatus}
                </p>
            )}
            {!failed && !compact && (
                <p className="text-sm text-stone-600">
                    {count
                        ? `Showing ${count} mapped ${count === 1 ? 'place' : 'places'} on this page`
                        : 'No mapped places for these results.'}
                </p>
            )}
        </div>
    );
}
