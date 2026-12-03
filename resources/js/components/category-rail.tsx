import { ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import CategoryIcon from '@/components/category-icon';
import { cn, shortCategoryName } from '@/lib/utils';

type Category = { slug: string; name: string };

const arrowClass =
    'absolute inset-y-0 my-auto hidden size-9 cursor-pointer place-items-center rounded-full border border-border bg-white text-brand-900 shadow-card transition-[border-color,box-shadow] hover:border-brand-300 hover:shadow-lift';

function Tab({
    pressed,
    label,
    icon,
    onClick,
}: {
    pressed: boolean;
    label: string;
    icon: ReactNode;
    onClick: () => void;
}) {
    return (
        <li className="shrink-0">
            <button
                type="button"
                aria-pressed={pressed}
                onClick={onClick}
                className={cn(
                    'flex min-h-11 cursor-pointer flex-col items-center gap-1.5 rounded-t-lg border-b-2 px-2 pt-2 pb-2.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700',
                    pressed
                        ? 'border-sun-500 text-brand-950 [&_svg]:text-sun-600'
                        : 'border-transparent text-stone-600 hover:border-brand-200 hover:text-brand-950 [&_svg]:text-stone-500 hover:[&_svg]:text-brand-700',
                )}
            >
                {icon}
                {label}
            </button>
        </li>
    );
}

/**
 * One row of category tabs that scrolls sideways, so it stays tidy however
 * many categories administrators add.
 */
export default function CategoryRail({
    categories,
    selected,
    onSelect,
}: {
    categories: Category[];
    selected: string | null;
    onSelect: (slug: string | null) => void;
}) {
    const rail = useRef<HTMLUListElement>(null);
    const [more, setMore] = useState({ before: false, after: false });

    useEffect(() => {
        const list = rail.current;
        if (!list) return;

        const measure = () => {
            const end = list.scrollWidth - list.clientWidth;
            setMore({
                before: list.scrollLeft > 4,
                after: list.scrollLeft < end - 4,
            });
        };
        // Also fires once on start, and again when the fonts finish loading.
        const observer = new ResizeObserver(measure);
        observer.observe(list);
        for (const item of list.children) observer.observe(item);
        list.addEventListener('scroll', measure, { passive: true });

        return () => {
            observer.disconnect();
            list.removeEventListener('scroll', measure);
        };
    }, [categories]);

    function slide(direction: 1 | -1) {
        const list = rail.current;
        if (!list) return;
        const still = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        list.scrollBy({
            left: direction * list.clientWidth * 0.75,
            behavior: still ? 'instant' : 'smooth',
        });
    }

    const edge = (faded: boolean) => (faded ? 'transparent' : 'black');
    const fade = `linear-gradient(to right, ${edge(more.before)}, black 4rem, black calc(100% - 4rem), ${edge(more.after)})`;

    return (
        <div className="relative border-b border-border">
            <ul
                ref={rail}
                aria-label="Categories"
                className="-mb-px flex [scrollbar-width:none] gap-3 overflow-x-auto sm:gap-5 [&::-webkit-scrollbar]:hidden"
                style={{ maskImage: fade, WebkitMaskImage: fade }}
            >
                <Tab
                    pressed={selected === null}
                    label="All"
                    icon={<LayoutGrid aria-hidden="true" className="size-6" />}
                    onClick={() => onSelect(null)}
                />
                {categories.map(({ slug, name }) => (
                    <Tab
                        key={slug}
                        pressed={selected === slug}
                        label={shortCategoryName(name)}
                        icon={
                            <CategoryIcon
                                slug={slug}
                                className="size-6"
                                strokeWidth={1.75}
                            />
                        }
                        onClick={() =>
                            onSelect(selected === slug ? null : slug)
                        }
                    />
                ))}
            </ul>
            {/* Mouse shortcuts only: keyboard and touch already scroll the row. */}
            <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => slide(-1)}
                className={cn(arrowClass, '-left-1', more.before && 'sm:grid')}
            >
                <ChevronLeft className="size-5" />
            </button>
            <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => slide(1)}
                className={cn(arrowClass, '-right-1', more.after && 'sm:grid')}
            >
                <ChevronRight className="size-5" />
            </button>
        </div>
    );
}
