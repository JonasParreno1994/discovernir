import { Link } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowUpRight,
    ChevronLeft,
    ChevronRight,
    Images,
    MapPin,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { Destination } from '@/types/public-tourism';

type AttractionPhoto = Destination['photos'][number];

function PhotoCredit({
    photo,
    className,
}: {
    photo: AttractionPhoto;
    className?: string;
}) {
    if (!photo.credit && !photo.license && !photo.source_url) {
        return null;
    }

    return (
        <figcaption className={cn('text-xs break-words', className)}>
            {photo.source_url ? (
                <a
                    href={photo.source_url}
                    className="underline underline-offset-2"
                >
                    {photo.credit || 'Photo Source'}
                </a>
            ) : (
                photo.credit
            )}
            {(photo.credit || photo.source_url) && photo.license && ' · '}
            {photo.license}
        </figcaption>
    );
}

function AttractionGallery({ photos }: { photos: AttractionPhoto[] }) {
    const [selectedIndex, setIndex] = useState(0);
    const index = selectedIndex % photos.length;
    const photo = photos[index];

    return (
        <Dialog>
            <DialogTrigger asChild>
                <button
                    type="button"
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-brand-100/35 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                    <Images className="size-4 shrink-0" aria-hidden="true" />
                    {photos.length === 1
                        ? 'View Photo'
                        : `View All ${photos.length} Photos`}
                </button>
            </DialogTrigger>
            <DialogContent
                aria-describedby={undefined}
                className="max-h-[calc(100dvh-2rem)] gap-3 overflow-y-auto rounded-2xl bg-stone-50 p-4 text-brand-950 sm:max-w-4xl sm:p-5 [&>button]:top-1 [&>button]:right-1 [&>button]:grid [&>button]:size-11 [&>button]:place-items-center"
            >
                <DialogTitle className="pr-8 font-heading text-2xl font-bold tracking-tight">
                    Photo Gallery
                </DialogTitle>
                <figure className="min-w-0">
                    <img
                        src={photo.url}
                        alt={photo.alt_text}
                        className="h-[min(58dvh,36rem)] w-full rounded-xl bg-stone-900 object-contain"
                    />
                    <PhotoCredit
                        photo={photo}
                        className="mt-2 text-stone-600"
                    />
                </figure>
                {photos.length > 1 && (
                    <div className="flex items-center justify-between gap-2 text-sm">
                        <button
                            type="button"
                            aria-label="Previous photo"
                            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border border-stone-200 hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2"
                            onClick={() =>
                                setIndex(
                                    (index + photos.length - 1) % photos.length,
                                )
                            }
                        >
                            <ChevronLeft
                                className="size-5"
                                aria-hidden="true"
                            />
                        </button>
                        <p
                            aria-live="polite"
                            aria-atomic="true"
                            className="tabular-nums"
                        >
                            Photo {index + 1} of {photos.length}
                        </p>
                        <button
                            type="button"
                            aria-label="Next photo"
                            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border border-stone-200 hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2"
                            onClick={() =>
                                setIndex((index + 1) % photos.length)
                            }
                        >
                            <ChevronRight
                                className="size-5"
                                aria-hidden="true"
                            />
                        </button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

export default function AttractionDetail({
    destination,
    backUrl,
    location,
    directions,
    visitDetails,
}: {
    destination: Omit<Destination, 'id' | 'slug'>;
    backUrl: string;
    location: string;
    directions: string | null;
    visitDetails: ReactNode;
}) {
    const { title, category, description, photos } = destination;
    const [cover, ...otherPhotos] = photos;

    return (
        <article className="py-5 sm:py-8 lg:pb-16">
            <Link
                href={backUrl}
                className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-brand-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
            >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to Destinations
            </Link>
            <header
                className={cn(
                    'overflow-hidden rounded-3xl bg-brand-900 text-white shadow-card',
                    cover && 'grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]',
                )}
            >
                <div className="flex min-w-0 flex-col justify-center bg-linear-to-br from-brand-800 to-brand-950 px-6 py-9 sm:p-10 lg:p-12">
                    {category && (
                        <p className="mb-4 text-xs font-semibold tracking-[0.12em] break-words text-sun-300 uppercase">
                            {category.name}
                        </p>
                    )}
                    <h1 className="font-heading text-4xl leading-[1.05] font-bold tracking-tight break-words sm:text-5xl lg:text-6xl">
                        {title}
                    </h1>
                    <p className="mt-5 flex items-start gap-2.5 leading-relaxed break-words text-brand-50">
                        <MapPin
                            className="mt-1 size-4 shrink-0 text-sun-300"
                            aria-hidden="true"
                        />
                        <span className="min-w-0">{location}</span>
                    </p>
                    {(directions || cover) && (
                        <div className="mt-7 flex flex-wrap gap-3">
                            {directions && (
                                <a
                                    href={directions}
                                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-sun-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-sun-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                                >
                                    Get Directions
                                    <ArrowUpRight
                                        className="size-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                </a>
                            )}
                            {cover && (
                                <AttractionGallery
                                    key={cover.url}
                                    photos={photos}
                                />
                            )}
                        </div>
                    )}
                </div>
                {cover && (
                    <div
                        className={cn(
                            'grid h-64 min-w-0 gap-1 bg-brand-950 sm:h-80 md:h-auto md:min-h-96 lg:min-h-[26rem]',
                            otherPhotos.length > 0 &&
                                'grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]',
                        )}
                    >
                        <figure className="relative min-h-0 overflow-hidden">
                            <img
                                src={cover.url}
                                alt={cover.alt_text}
                                fetchPriority="high"
                                className="absolute inset-0 size-full object-cover"
                            />
                            <PhotoCredit
                                photo={cover}
                                className="absolute inset-x-0 bottom-0 bg-black/65 px-3 py-1.5 text-white"
                            />
                        </figure>
                        {otherPhotos.length > 0 && (
                            <div className="grid min-h-0 auto-rows-fr gap-1">
                                {otherPhotos.slice(0, 2).map((photo) => (
                                    <figure
                                        key={photo.url}
                                        className="relative min-h-0 overflow-hidden"
                                    >
                                        <img
                                            src={photo.url}
                                            alt={photo.alt_text}
                                            className="absolute inset-0 size-full object-cover"
                                        />
                                        <PhotoCredit
                                            photo={photo}
                                            className="absolute inset-x-0 bottom-0 bg-black/65 px-3 py-1.5 text-white"
                                        />
                                    </figure>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </header>
            {(description || visitDetails) && (
                <div
                    className={cn(
                        'mt-8 grid items-start gap-8 sm:mt-10',
                        description &&
                            visitDetails &&
                            'lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-12',
                    )}
                >
                    {description && (
                        <section aria-labelledby="about-attraction">
                            <h2
                                id="about-attraction"
                                className="font-heading text-3xl font-bold tracking-tight break-words text-brand-950 sm:text-4xl"
                            >
                                About {title}
                            </h2>
                            <p className="mt-4 max-w-prose leading-8 break-words whitespace-pre-line text-stone-700">
                                {description}
                            </p>
                        </section>
                    )}
                    {visitDetails}
                </div>
            )}
        </article>
    );
}
