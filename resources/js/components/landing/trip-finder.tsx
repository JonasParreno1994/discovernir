import CategoryIcon from '@/components/category-icon';
import ExploreAddressForm from '@/components/explore-address-form';
import type { ExplorerOptions } from '@/types/public-tourism';

export default function TripFinder({
    provinces,
    lgus,
    categories,
    onCategory,
}: Pick<ExplorerOptions, 'provinces' | 'lgus' | 'categories'> & {
    onCategory: (slug: string) => void;
}) {
    return (
        <div
            id="explore-by-address"
            className="relative z-10 mx-auto -mt-12 w-full max-w-7xl px-4 sm:-mt-20 sm:px-6"
        >
            <div className="rounded-3xl border border-border bg-white p-5 shadow-lift sm:p-7">
                <ExploreAddressForm
                    provinces={provinces}
                    lgus={lgus}
                    showHeading
                    plain
                />
                {categories.length > 0 && (
                    <div className="mt-6 border-t border-border pt-5 lg:flex lg:items-center lg:gap-6">
                        <p
                            id="finder-categories"
                            className="shrink-0 text-sm font-semibold text-brand-950"
                        >
                            Or start with what you enjoy
                        </p>
                        <ul
                            aria-labelledby="finder-categories"
                            className="-mx-5 mt-3 flex [scrollbar-width:none] gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:flex-wrap sm:px-0 lg:mt-0"
                        >
                            {categories.map(({ slug, name }) => (
                                <li key={slug} className="shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => onCategory(slug)}
                                        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-brand-50 pr-4 pl-1.5 text-sm font-medium text-brand-900 transition-colors hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                                    >
                                        <span className="grid size-8 place-items-center rounded-full bg-white text-sun-600">
                                            <CategoryIcon
                                                slug={slug}
                                                className="size-4"
                                            />
                                        </span>
                                        {name}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
}
