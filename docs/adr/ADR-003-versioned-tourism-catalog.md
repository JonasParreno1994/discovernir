# ADR-003: Versioned attraction and enterprise catalogs

Date: 16 November 2026. Status: implemented for Phase 3.

The user authorized Phase 3 only. Laravel 13, Inertia 3, React, PostgreSQL, Pest and pnpm remain the accepted stack. No earlier attraction, enterprise, category or media tables/content existed in this repository; existing authentication and organization modules are retained. The unrelated Discover Sipalay workspace is untouched.

## Storage and tenant boundaries

Attractions and enterprises share a typed catalog aggregate: catalog_categories, catalog_listings, catalog_revisions and catalog_media. This implements the specification's conceptual catalog entities without duplicating the same versioning, upload and publication rules. Revisions store validated structured hours, fees, amenities and services in JSONB; indexed columns hold category, title, coordinates, state and version. Foreign keys tie revision pointers to the same listing and organization/LGU pairs to their actual organization. A soft deletion preserves the revision and audit history.

Attractions belong to their managing LGU office organization. Enterprise listings belong to a verified, active enterprise organization and its immutable location LGU. No enterprise self-onboarding bypasses Phase 1 organization verification. Enterprise owners/staff can create drafts only in that tenant; an LGU reviewer cannot edit an enterprise's content. Staff can edit revisions they created; office administrators/enterprise owners can edit their own organization's records. Archiving belongs to office administrators or enterprise owners.

Private reads are scoped to the selected approved membership before lookup and additionally checked by policies. Guessed write IDs are policy-checked in FormRequests and transactional services. Platform, regional, provincial and research roles inherit no operational catalog access. Bacolod's independent authority follows its own LGU identifier without province-based write inheritance.

## Drafts, reviews and publication

The latest revision and public revision have separate foreign keys. A saved approved/rejected record creates a new draft. Submitted, approved and rejected revisions are immutable through the application, except the review's explicit state/decision metadata. Draft changes advance an optimistic lock counter. Write operations lock the listing and recheck both revision ID and counter, preventing stale browser tabs from overwriting newer content.

Submission requires an explicit publication consent and revalidates the stored draft. Only an active LGU administrator in the same LGU can review submitted material. The author, submitter and every contributor to that draft are excluded from reviewing it; changes need another administrator. This is an application authority rule for authorized office memberships, not evidence that an actual government office has approved this installation. The operator must onboard the appropriate authorized office and reviewer.

Approval records the reviewer, evidence/reason, time and version, then atomically replaces the public pointer. Rejection preserves any earlier approved publication. Withdrawal immediately removes the public pointer and needs a fresh draft/submission/review to publish again. Draft edits, draft media, registration references and review notes are never serialized by the anonymous API. Review screens and queues also exclude another organization's unsubmitted edits. Published values may be inspected while a replacement draft is private.

Names use Unicode NFKC normalization, whitespace normalization and Unicode case folding. SHA-256 keys avoid database index length overflow for long Unicode names. Duplicate checks reserve the current draft title and the title still publicly approved within kind/LGU; generic errors disclose no other tenant's private content. A transaction advisory lock serializes name reservations per LGU; a partial unique index is the final guard for active draft-name reservations. Duplicate detection is exact after normalization, not fuzzy matching or automated entity resolution.

Every content/workflow/category/photo change appends an audit event in the same transaction. Review reasons remain in the private revision; public DTOs explicitly whitelist fields. The history screen shows the latest 50 revisions and 40 events; full history remains in the database and the existing platform audit view.

## Coordinates and public queries

Coordinates are WGS84 longitude/latitude values with seven decimal places, paired nullability, bounds and an explicit recorded accuracy. A barangay must belong to the listing's LGU. Numeric range validation does not prove the coordinates fall within an official geographic boundary; reviewers check the source and location.

Native PostgreSQL point geometry and a GiST expression index support bounded rectangle searches without installing PostGIS. API box order is west,south,east,north, and GeoJSON point order is longitude,latitude. Dateline-crossing boxes are rejected. No spherical distances, containment of official polygons, or PostGIS functionality is claimed. See [PostgreSQL geometric operators](https://www.postgresql.org/docs/18/functions-geometry.html) and [GiST operator classes](https://www.postgresql.org/docs/18/gist.html).

The public API is anonymous and read-only. Its Eloquent scope requires an approved public pointer and an available verified organization on every request. Search and geography/category/bbox filtering operate on the approved revision, with bound parameters. Page sizes are capped at 50; GeoJSON requires a valid bbox and caps features at 500 with a truncation flag. Photos load through a single eager query per page. Responses use no-store so withdrawn content should not be retained by compliant caches.

## Photos

A dedicated local catalog disk is private and has no public symlink or automatic temporary serving. Requests and the photo service validate real image contents, filename extension, MIME, size (5 MB), dimensions (100–5,000 pixels per side), count (10 per revision), alt text, photographer/rights-holder credit, license and publication rights confirmation. SVG, scripts and other non-raster files are rejected. Creative Commons attribution licenses require a source URL. Rights are asserted by the uploader and manually checked by the reviewer; no automated rights clearance is claimed.

GD decodes images and creates a fresh JPEG at quality 85, maximum 2,400 pixels per side, stripping the original metadata and client filename. Transparent areas become white. Private originals are not retained. The server generates a UUID path. See [Laravel file validation](https://laravel.com/framework/docs/validation/latest), [PHP GD decoding](https://www.php.net/manual/en/function.imagecreatefromstring.php) and [JPEG encoding](https://www.php.net/manual/en/function.imagejpeg.php).

Owner/reviewer photo controllers recheck authorization. Public photo requests must belong to the currently approved snapshot. Removing photos from a new draft does not alter the old approved snapshot. Failed audit/storage transactions compensate newly stored files. Archiving immediately denies photo access and removes files after commit; the trusted nir:purge-catalog-media command retries archived-file cleanup after storage failures or interrupted requests. Historical media metadata is retained. No antivirus service is configured or claimed.

The bundled PHP GD extension was enabled locally, with the previous PHP configuration saved privately under .local. Native PHP and the development Docker image use a 512 MB memory limit, 5 MB file-upload limit and 8 MB post-body limit. Local development opcode caching is disabled after reproducing a startup failure following extension changes; the ordinary native login entrypoint was then verified successfully. This is development runtime configuration, not a production cache recommendation. Long-running web/worker processes must restart to load the settings. No Composer or JavaScript library was added.

## Phase boundary

This phase supplies catalog operations, moderation, validation, audit history and public listing endpoints. Homepage CMS, interactive discovery UI, arrivals, AI, reservations and payment work are outside this phase. Official PSGC import, real authorized pilot organizations and production deployment verification remain operator/data dependencies.
