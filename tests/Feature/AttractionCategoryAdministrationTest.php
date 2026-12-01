<?php

use App\Models\CatalogCategory;
use App\Models\OrganizationMembership;
use App\Models\Region;
use App\Services\LguApplications;
use Inertia\Testing\AssertableInertia as Assert;

function attractionCategoryAdministrator(): OrganizationMembership
{
    $region = Region::factory()->create(['psgc_code' => LguApplications::REGION_CODE]);

    return OrganizationMembership::factory()->regionalAdmin($region)->create();
}

test('NIR Tourism administrators can list create update and delete attraction categories', function () {
    $admin = attractionCategoryAdministrator();
    CatalogCategory::factory()->create(['kind' => 'enterprise']);
    $index = route('catalog-categories.index', ['kind' => 'attraction']);

    catalogActAs($admin)->get(route('catalog-categories.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('catalog/categories')
            ->where('kind', 'attraction')->has('categories.data', 0)
            ->where('tenancy.canManageCatalogCategories', true));

    $this->from($index)->post(route('catalog-categories.store'), [
        'kind' => 'attraction', 'name' => 'Waterfall', 'slug' => 'waterfall', 'is_active' => true,
    ])->assertRedirect($index);

    $category = CatalogCategory::query()->where('slug', 'waterfall')->sole();
    $this->get($index)->assertInertia(fn (Assert $page) => $page->has('categories.data', 1)
        ->where('categories.data.0.name', 'Waterfall')->where('categories.data.0.revisions_exists', false));

    $this->from($index)->patch(route('catalog-categories.update', $category), [
        'name' => 'Waterfalls', 'is_active' => false,
    ])->assertRedirect($index);
    $this->assertDatabaseHas('catalog_categories', ['id' => $category->id, 'name' => 'Waterfalls', 'slug' => 'waterfall', 'is_active' => false]);

    $this->delete(route('catalog-categories.destroy', $category))->assertRedirect($index);
    $this->assertModelMissing($category);
    $this->assertDatabaseHas('audit_logs', ['action' => 'catalog.category_deleted', 'actor_id' => $admin->user_id, 'subject_id' => $category->id]);
});

test('NIR Tourism administrators can manage enterprise categories in their own table', function () {
    CatalogCategory::factory()->create(['kind' => 'attraction']);
    $index = route('catalog-categories.index', ['kind' => 'enterprise']);
    catalogActAs(attractionCategoryAdministrator())->from($index)->post(route('catalog-categories.store'), [
        'kind' => 'enterprise', 'name' => 'Hotel', 'slug' => 'hotel', 'is_active' => true,
    ])->assertRedirect($index);

    $enterprise = CatalogCategory::query()->where('kind', 'enterprise')->sole();
    $this->get($index)->assertInertia(fn (Assert $page) => $page->where('kind', 'enterprise')->has('categories.data', 1)
        ->where('categories.data.0.id', $enterprise->id));
    $this->from($index)->patch(route('catalog-categories.update', $enterprise), ['name' => 'Hotels', 'is_active' => false])->assertRedirect($index);
    $this->assertDatabaseHas('catalog_categories', ['id' => $enterprise->id, 'name' => 'Hotels', 'is_active' => false]);
    $this->delete(route('catalog-categories.destroy', $enterprise))->assertRedirect($index);
    $this->assertModelMissing($enterprise);
});

test('LGU accounts and regional administrators outside NIR cannot manage catalog categories', function (string $role, string $kind) {
    $category = CatalogCategory::factory()->create(['kind' => $kind]);
    $member = $role === 'lgu' ? tenantMember() : OrganizationMembership::factory()->regionalAdmin(Region::factory()->create())->create();

    catalogActAs($member)->get(route('catalog-categories.index', ['kind' => $kind]))->assertForbidden();
    $this->postJson(route('catalog-categories.store'), [
        'kind' => $kind, 'name' => 'Sample category', 'slug' => 'sample-category', 'is_active' => true,
    ])->assertForbidden();
    $this->patchJson(route('catalog-categories.update', $category), ['name' => 'Beaches', 'is_active' => true])->assertForbidden();
    $this->deleteJson(route('catalog-categories.destroy', $category))->assertForbidden();
})->with(['lgu', 'other region'])->with(['attraction', 'enterprise']);

test('an attraction category referenced by a catalog revision can be deactivated but cannot be deleted', function () {
    $listing = catalogFixture(tenantMember());
    $revision = $listing->latestRevision;
    $category = $revision->category;

    catalogActAs(attractionCategoryAdministrator())->get(route('catalog-categories.index'))
        ->assertInertia(fn (Assert $page) => $page->where('categories.data.0.revisions_exists', true));

    $this->deleteJson(route('catalog-categories.destroy', $category))->assertUnprocessable()->assertJsonValidationErrors('category');
    $this->patchJson(route('catalog-categories.update', $category), ['name' => $category->name, 'is_active' => false])->assertRedirect();
    expect($category->fresh()->is_active)->toBeFalse()
        ->and($revision->fresh()->category_id)->toBe($category->id);
});
