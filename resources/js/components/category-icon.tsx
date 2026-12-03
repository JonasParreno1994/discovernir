import {
    Backpack,
    BedDouble,
    Building2,
    Church,
    Drama,
    FerrisWheel,
    Fish,
    HeartPulse,
    Landmark,
    Leaf,
    MapPin,
    Mountain,
    Tent,
    Tractor,
    TreePalm,
    Utensils,
    Waves,
    type LucideIcon,
    type LucideProps,
} from 'lucide-react';

// Administrators add categories freely, so match on the words in the slug.
// The first match wins, so narrower words come before broader ones.
const icons: [RegExp, LucideIcon][] = [
    [/beach|island|coast/, TreePalm],
    [/waterfall|falls|river|lake|spring/, Waves],
    [/marine|dive|diving|reef|sea/, Fish],
    [/relig|church|shrine|pilgrim|cathedral|chapel/, Church],
    [/histor|heritage|museum|monument/, Landmark],
    [/cultur|festival/, Drama],
    [/eco|conservation|wildlife|sanctuary/, Leaf],
    [/farm|agri|plantation|orchard/, Tractor],
    [/health|wellness|healing|spa\b/, HeartPulse],
    [/man-made|manmade|structure|tower|bridge/, Building2],
    [/adventure|trek|hiking|zipline|climb/, Backpack],
    [/recreation|leisure|amusement|theme-park/, FerrisWheel],
    [/camp/, Tent],
    [/food|restaurant|dining|culinary|delicac/, Utensils],
    [/accommodation|hotel|resort|stay|lodg/, BedDouble],
    [/nature|natural|mountain|hill|cave|view|forest|park/, Mountain],
];

export default function CategoryIcon({
    slug,
    ...props
}: LucideProps & { slug: string }) {
    const Icon = icons.find(([words]) => words.test(slug))?.[1] ?? MapPin;

    return <Icon aria-hidden="true" {...props} />;
}
