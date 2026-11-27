import { Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Field, Pager, Panel, RegistryPage } from '@/components/registry-ui';
import { create, index, show } from '@/routes/catalog';
import type { CatalogIndexProps } from '@/types/catalog';
export default function CatalogIndex({
    kind,
    search,
    listings,
}: CatalogIndexProps) {
    const form = useForm({ search });
    return (
        <RegistryPage
            title={
                kind === 'attraction' ? 'Tourism spots' : 'Enterprise catalog'
            }
            description="Manage your organization’s drafts and review their publication status."
        >
            <div className="flex flex-wrap justify-between gap-4">
                <form
                    className="flex items-end gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.get(index(kind).url, { preserveState: true });
                    }}
                >
                    <Field
                        id="catalog-search"
                        label="Search your listings"
                        value={form.data.search}
                        onChange={(e) => form.setData('search', e.target.value)}
                    />
                    <Button variant="outline" disabled={form.processing}>
                        Search
                    </Button>
                </form>
                <Button asChild>
                    <Link href={create(kind)}>
                        {kind === 'attraction'
                            ? 'Add tourism spot'
                            : 'Add enterprise listing'}
                    </Link>
                </Button>
            </div>
            <Panel title="Your listings">
                <ul className="divide-y">
                    {listings.data.map((row) => (
                        <li
                            key={row.id}
                            className="flex flex-wrap justify-between gap-3 py-4"
                        >
                            <Link
                                className="font-medium underline"
                                href={show(row.id)}
                            >
                                {row.latest_revision?.title}
                            </Link>
                            <span className="text-sm text-muted-foreground">
                                Revision {row.latest_revision?.version} ·{' '}
                                {row.latest_revision?.status} ·{' '}
                                {row.published_revision_id
                                    ? 'Published version available'
                                    : 'Not published'}
                            </span>
                        </li>
                    ))}
                </ul>
                {!listings.data.length && (
                    <p>No listings yet. Create a draft to get started.</p>
                )}
                <Pager data={listings} />
            </Panel>
        </RegistryPage>
    );
}
