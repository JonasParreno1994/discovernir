import { formatUiLabel } from '@/lib/utils';
import { useForm } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
    ErrorList,
    Field,
    Pager,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { destroy, store, update } from '@/routes/catalog-categories';
import type { Paginated } from '@/types/tenancy';

type CatalogKind = 'attraction' | 'enterprise';
type Category = {
    id: number;
    name: string;
    slug: string;
    kind: CatalogKind;
    is_active: boolean;
    revisions_exists: boolean;
    enterprise_applications_exists: boolean;
};

function CategoryEditor({
    category,
    kind,
    kinds,
}: {
    category?: Category;
    kind: CatalogKind | null;
    kinds: CatalogKind[];
}) {
    const [open, setOpen] = useState(false);
    const initialData = {
        name: category?.name ?? '',
        slug: '',
        kind: category?.kind ?? kind ?? 'attraction',
        is_active: category?.is_active ?? true,
    };
    const form = useForm(initialData);
    const key = category?.id ?? 'new';

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (form.processing) return;
                if (next) {
                    form.setData(initialData);
                    form.clearErrors();
                }
                setOpen(next);
            }}
        >
            <DialogTrigger asChild>
                {category ? (
                    <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Edit ${category.name}`}
                    >
                        Edit
                    </Button>
                ) : (
                    <Button>
                        <Plus aria-hidden="true" /> Add Category
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent>
                <DialogTitle>
                    {category ? 'Edit Category' : 'Add Category'}
                </DialogTitle>
                <DialogDescription>
                    {category
                        ? 'Update the category name and availability.'
                        : 'Enter a name and an identifier for the category.'}
                </DialogDescription>
                <form
                    className="space-y-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const options = {
                            preserveScroll: true,
                            onSuccess: () => setOpen(false),
                        };
                        if (category) {
                            form.transform(({ name, is_active }) => ({
                                name,
                                is_active,
                            }));
                            form.patch(update(category.id).url, options);
                        } else {
                            form.post(store().url, options);
                        }
                    }}
                >
                    <ErrorList errors={form.errors} />
                    <Field
                        id={`category-name-${key}`}
                        label="Name"
                        value={form.data.name}
                        onChange={(event) =>
                            form.setData('name', event.target.value)
                        }
                        minLength={2}
                        maxLength={120}
                        aria-invalid={!!form.errors.name}
                        required
                    />
                    {!category && (
                        <Field
                            id="category-identifier"
                            label="Identifier"
                            placeholder="e.g. waterfall"
                            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                            title="Use lowercase letters, numbers, and hyphens between words."
                            value={form.data.slug}
                            onChange={(event) =>
                                form.setData('slug', event.target.value)
                            }
                            maxLength={140}
                            aria-invalid={!!form.errors.slug}
                            required
                        />
                    )}
                    {!category && kind === null && (
                        <SelectField
                            id="category-catalog"
                            label="Catalog"
                            value={form.data.kind}
                            onChange={(event) =>
                                form.setData(
                                    'kind',
                                    event.target.value === 'enterprise'
                                        ? 'enterprise'
                                        : 'attraction',
                                )
                            }
                        >
                            {kinds.map((value) => (
                                <option key={value} value={value}>
                                    {value === 'attraction'
                                        ? 'Attraction'
                                        : 'Enterprise'}
                                </option>
                            ))}
                        </SelectField>
                    )}
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={form.data.is_active}
                            onChange={(event) =>
                                form.setData('is_active', event.target.checked)
                            }
                        />
                        Available For New Records
                    </label>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                            >
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button type="submit" disabled={form.processing}>
                            {category ? 'Save Changes' : 'Create Category'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function DeleteCategory({ category }: { category: Category }) {
    const [open, setOpen] = useState(false);
    const form = useForm({});

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (form.processing) return;
                if (next) form.clearErrors();
                setOpen(next);
            }}
        >
            <DialogTrigger asChild>
                <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    aria-label={`Delete ${category.name}`}
                >
                    Delete
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogTitle>Delete Category?</DialogTitle>
                <DialogDescription>
                    {category.name} will be permanently deleted.
                </DialogDescription>
                <ErrorList errors={form.errors} />
                <DialogFooter>
                    <DialogClose asChild>
                        <Button variant="outline" disabled={form.processing}>
                            Cancel
                        </Button>
                    </DialogClose>
                    <Button
                        variant="destructive"
                        disabled={form.processing}
                        onClick={() => {
                            form.delete(destroy(category.id).url, {
                                preserveScroll: true,
                                onSuccess: () => setOpen(false),
                            });
                        }}
                    >
                        Delete Category
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export default function Categories({
    categories,
    kind,
    kinds,
}: {
    categories: Paginated<Category>;
    kind: CatalogKind | null;
    kinds: CatalogKind[];
}) {
    const title =
        kind === 'attraction'
            ? 'Tourist Attraction Category'
            : kind === 'enterprise'
              ? 'Enterprise Category'
              : 'Catalog Categories';

    return (
        <RegistryPage
            title={title}
            description="Categories in use can be deactivated in Edit."
        >
            <div className="flex justify-end">
                <CategoryEditor kind={kind} kinds={kinds} />
            </div>
            <div className="overflow-x-auto rounded-xl border bg-card">
                <table className="w-full text-left text-sm">
                    <caption className="sr-only">{title}</caption>
                    <thead className="bg-muted/40">
                        <tr>
                            <th scope="col" className="px-4 py-3 font-medium">
                                Name
                            </th>
                            <th scope="col" className="px-4 py-3 font-medium">
                                Identifier
                            </th>
                            {kind === null && (
                                <th
                                    scope="col"
                                    className="px-4 py-3 font-medium"
                                >
                                    Catalog
                                </th>
                            )}
                            <th scope="col" className="px-4 py-3 font-medium">
                                Status
                            </th>
                            <th
                                scope="col"
                                className="px-4 py-3 text-right font-medium"
                            >
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y border-t">
                        {categories.data.map((category) => (
                            <tr key={category.id}>
                                <th
                                    scope="row"
                                    className="px-4 py-3 font-medium break-words"
                                >
                                    {category.name}
                                </th>
                                <td className="px-4 py-3 break-words text-muted-foreground">
                                    {category.slug}
                                </td>
                                {kind === null && (
                                    <td className="px-4 py-3">
                                        {formatUiLabel(category.kind)}
                                    </td>
                                )}
                                <td className="px-4 py-3">
                                    <Badge
                                        variant={
                                            category.is_active
                                                ? 'secondary'
                                                : 'outline'
                                        }
                                    >
                                        {category.is_active
                                            ? 'Active'
                                            : 'Inactive'}
                                    </Badge>
                                </td>
                                <td className="px-4 py-3">
                                    <div className="flex items-center justify-end gap-2">
                                        <CategoryEditor
                                            category={category}
                                            kind={kind}
                                            kinds={kinds}
                                        />
                                        {category.revisions_exists ||
                                        category.enterprise_applications_exists ? (
                                            <span className="text-xs whitespace-nowrap text-muted-foreground">
                                                In Use
                                            </span>
                                        ) : (
                                            <DeleteCategory
                                                category={category}
                                            />
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {categories.data.length === 0 && (
                            <tr>
                                <td
                                    colSpan={kind === null ? 5 : 4}
                                    className="px-4 py-8 text-center text-muted-foreground"
                                >
                                    No categories yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <Pager data={categories} />
        </RegistryPage>
    );
}
