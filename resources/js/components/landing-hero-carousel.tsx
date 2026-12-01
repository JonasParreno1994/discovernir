import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import LandscapeScene from '@/components/landscape-scene';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

function subscribeToMotionPreference(onChange: () => void) {
    const query = window.matchMedia(reducedMotionQuery);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}

export default function LandingHeroCarousel({
    photos,
    children,
    compact = false,
    sectionId = compact ? undefined : 'home',
    labelledBy = compact ? 'tourist-account-title' : 'hero-title',
}: {
    photos: (string | { url: string; alt: string })[];
    children: ReactNode;
    compact?: boolean;
    sectionId?: string;
    labelledBy?: string;
}) {
    const [slide, setSlide] = useState(0);
    const [playOverride, setPlayOverride] = useState<boolean | null>(null);
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    const reducedMotion = useSyncExternalStore(
        subscribeToMotionPreference,
        () => window.matchMedia(reducedMotionQuery).matches,
        () => false,
    );
    const total = photos.length;
    const active = total ? slide % total : 0;
    const playing = playOverride ?? !reducedMotion;
    const rotating = playing && total > 1 && !hovered && !focused;

    useEffect(() => {
        if (!rotating) return;
        const timer = window.setTimeout(
            () => setSlide((active + 1) % total),
            6500,
        );
        return () => window.clearTimeout(timer);
    }, [active, rotating, total]);

    const current = photos[active];
    const next = total > 1 ? photos[(active + 1) % total] : undefined;
    const nextPhoto = typeof next === 'string' ? next : next?.url;
    useEffect(() => {
        if (nextPhoto) {
            const image = new Image();
            image.src = nextPhoto;
        }
    }, [nextPhoto]);

    return (
        <section
            id={sectionId}
            aria-labelledby={labelledBy}
            aria-roledescription={total > 1 ? 'carousel' : undefined}
            className={
                compact
                    ? 'relative isolate overflow-hidden rounded-3xl bg-brand-900 py-9 text-white sm:py-12'
                    : cn(
                          'relative isolate flex min-h-[32rem] flex-col justify-center overflow-hidden bg-brand-950 pt-14 text-white sm:pt-16 lg:min-h-[clamp(36rem,82svh,52rem)] lg:pb-40',
                          // Phones and tablets show the illustration below the text.
                          current
                              ? 'pb-32 sm:min-h-[clamp(36rem,82svh,52rem)] sm:pb-40'
                              : 'pb-80 sm:pb-104',
                      )
            }
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocus={() => setFocused(true)}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                    setFocused(false);
            }}
        >
            {current && (
                <>
                    <img
                        key={
                            typeof current === 'string' ? current : current.url
                        }
                        src={
                            typeof current === 'string' ? current : current.url
                        }
                        alt={typeof current === 'string' ? '' : current.alt}
                        fetchPriority={active === 0 ? 'high' : 'auto'}
                        className="absolute inset-0 -z-20 size-full animate-in object-cover duration-700 fade-in motion-reduce:animate-none"
                    />
                    <div
                        aria-hidden="true"
                        className={
                            compact
                                ? 'absolute inset-0 -z-10 bg-linear-to-r from-brand-950/95 via-brand-900/85 to-brand-800/45'
                                : 'absolute inset-0 -z-10 bg-linear-to-r from-brand-950/90 via-brand-950/65 to-brand-950/40 sm:to-brand-950/50 lg:to-brand-950/10'
                        }
                    />
                </>
            )}
            {!current && (
                <>
                    <LandscapeScene
                        banner={compact}
                        className={
                            compact
                                ? 'absolute inset-0 -z-20'
                                : 'absolute inset-x-0 bottom-0 -z-20 h-88 [mask-image:linear-gradient(to_bottom,transparent,black_18%)] sm:h-120 lg:inset-0 lg:h-full lg:[mask-image:none]'
                        }
                    />
                    {compact && (
                        <div
                            aria-hidden="true"
                            className="absolute inset-0 -z-10 bg-linear-to-r from-brand-950/90 to-brand-950/60 sm:from-brand-950/80 sm:to-transparent sm:to-70%"
                        />
                    )}
                </>
            )}
            <div
                className={
                    compact ? 'px-6 sm:px-10' : 'mx-auto w-full max-w-7xl px-6'
                }
            >
                {children}
                {total > 1 && (
                    <div
                        role="group"
                        aria-label="Carousel Controls"
                        className={
                            compact
                                ? 'mt-4 flex flex-wrap items-center gap-2'
                                : 'mt-8 flex flex-wrap items-center gap-2'
                        }
                    >
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-11 rounded-full border border-white/40 bg-brand-950/50 text-white hover:bg-white hover:text-brand-900"
                            aria-label="Previous Photo"
                            onClick={() =>
                                setSlide((active + total - 1) % total)
                            }
                        >
                            <ChevronLeft aria-hidden="true" />
                        </Button>
                        <span
                            aria-live={rotating ? 'off' : 'polite'}
                            className="rounded-full bg-brand-950/70 px-3 py-1.5 text-xs font-semibold tabular-nums"
                        >
                            <span className="sr-only">Photo </span>
                            {active + 1} / {total}
                        </span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-11 rounded-full border border-white/40 bg-brand-950/50 text-white hover:bg-white hover:text-brand-900"
                            aria-label="Next Photo"
                            onClick={() => setSlide((active + 1) % total)}
                        >
                            <ChevronRight aria-hidden="true" />
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-11 rounded-full border border-white/40 bg-brand-950/50 text-white hover:bg-white hover:text-brand-900"
                            aria-label={
                                playing ? 'Pause Slideshow' : 'Play Slideshow'
                            }
                            onClick={() => setPlayOverride(!playing)}
                        >
                            {playing ? (
                                <Pause aria-hidden="true" />
                            ) : (
                                <Play aria-hidden="true" />
                            )}
                        </Button>
                    </div>
                )}
            </div>
        </section>
    );
}
