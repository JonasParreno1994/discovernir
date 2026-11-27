import { useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import {
    Field,
    SelectField,
    ErrorList,
    Panel,
    Pager,
    RegistryPage,
} from '@/components/registry-ui';
import { store, update } from '@/routes/catalog-categories';
import type { Paginated } from '@/types/tenancy';
type Category = {
    id: number;
    name: string;
    slug: string;
    kind: string;
    is_active: boolean;
};
function CategoryRow({ category }: { category: Category }) {
    const form = useForm({
        name: category.name,
        is_active: category.is_active,
    });
    return (
        <form
            className="grid items-end gap-3 border-b py-4 sm:grid-cols-3"
            onSubmit={(e) => {
                e.preventDefault();
                form.patch(update(category.id).url);
            }}
        >
            <Field
                id={'category-name-' + category.id}
                label={category.kind + ' · ' + category.slug}
                value={form.data.name}
                onChange={(e) => form.setData('name', e.target.value)}
                required
                error={form.errors.name}
            />
            <label className="flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    checked={form.data.is_active}
                    onChange={(e) =>
                        form.setData('is_active', e.target.checked)
                    }
                />
                Available for new drafts
            </label>
            <Button variant="outline" disabled={form.processing}>
                Save category
            </Button>
            <ErrorList errors={form.errors} />
        </form>
    );
}
export default function Categories({
    categories,
    kinds,
}: {
    categories: Paginated<Category>;
    kinds: string[];
}) {
    const form = useForm({
        name: '',
        slug: '',
        kind: 'attraction',
        is_active: true,
    });
    return (
        <RegistryPage
            title="Catalog categories"
            description="Maintain reference categories. Deactivating a category prevents new submissions; reviewed listing snapshots retain their labels."
        >
            <Panel title="Categories">
                {categories.data.map((row) => (
                    <CategoryRow
                        key={row.id + ':' + row.name + ':' + row.is_active}
                        category={row}
                    />
                ))}
                {!categories.data.length && <p>No categories configured.</p>}
                <Pager data={categories} />
            </Panel>
            <Panel title="Create category">
                <form
                    className="grid gap-4 sm:grid-cols-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(store().url, {
                            onSuccess: () => form.reset('name', 'slug'),
                        });
                    }}
                >
                    <Field
                        id="category-name"
                        label="Name"
                        required
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        error={form.errors.name}
                    />
                    <Field
                        id="category-slug"
                        label="Short identifier (lowercase words separated by hyphens)"
                        required
                        value={form.data.slug}
                        onChange={(e) => form.setData('slug', e.target.value)}
                        error={form.errors.slug}
                    />
                    <SelectField
                        id="category-kind"
                        label="Catalog"
                        value={form.data.kind}
                        onChange={(e) => form.setData('kind', e.target.value)}
                    >
                        {kinds.map((kind) => (
                            <option key={kind}>{kind}</option>
                        ))}
                    </SelectField>
                    <ErrorList errors={form.errors} />
                    <div>
                        <Button disabled={form.processing}>
                            Create category
                        </Button>
                    </div>
                </form>
            </Panel>
        </RegistryPage>
    );
}
