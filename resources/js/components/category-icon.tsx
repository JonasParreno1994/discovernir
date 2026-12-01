import {
    BedDouble,
    Fish,
    Landmark,
    MapPin,
    Mountain,
    Tent,
    TreePalm,
    Utensils,
    Waves,
    type LucideIcon,
    type LucideProps,
} from 'lucide-react';

// Administrators add categories freely, so match on the words in the slug.
const icons: [RegExp, LucideIcon][] = [
    [/beach|island|coast/, TreePalm],
    [/waterfall|falls|river|lake|spring/, Waves],
    [/marine|dive|diving|reef/, Fish],
    [/culture|heritage|histor|church|museum/, Landmark],
    [/leisure|recreation|camp|adventure|park/, Tent],
    [/food|restaurant|dining|culinary/, Utensils],
    [/accommodation|hotel|resort|stay/, BedDouble],
    [/nature|natural|mountain|hill|cave|view/, Mountain],
];

export default function CategoryIcon({
    slug,
    ...props
}: LucideProps & { slug: string }) {
    const Icon = icons.find(([words]) => words.test(slug))?.[1] ?? MapPin;

    return <Icon aria-hidden="true" {...props} />;
}
