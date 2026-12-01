# Public catalog API (Phase 3)

The API is anonymous, read-only and limited to approved listing versions belonging to active, verified organizations. Private editing uses Inertia web routes with the existing session, CSRF, verified-account and MFA protections.

## Routes

| Method | Route                                                  | Purpose                                                         |
| ------ | ------------------------------------------------------ | --------------------------------------------------------------- |
| GET    | /api/public/attractions                                | Paginated approved attractions                                  |
| GET    | /api/public/attractions/{slug}                         | One approved attraction                                         |
| GET    | /api/public/enterprises                                | Paginated approved enterprise listings                          |
| GET    | /api/public/enterprises/{slug}                         | One approved enterprise listing                                 |
| GET    | /api/public/attractions/map?bbox=west,south,east,north | Bounded GeoJSON FeatureCollection                               |
| GET    | /api/public/media/{id}                                 | Processed photo on a currently approved version                 |
| GET    | /api/public/places                                     | Paginated, approved attractions and businesses with coordinates |

Pass `categories[]` with multiple category slugs to match any selected category.

List filters: search (up to 100 characters), lgu_id, province_id, region_id (registry IDs), category (category slug), bbox, page and per_page (1–50, default 20). Filters operate on the public revision. The map accepts the same content filters, requires bbox and caps results at 500. Its truncated flag indicates more matching records; narrow the box before requesting another map result. Dateline-crossing or zero-area boxes are invalid.

List responses use Laravel resource data, links, meta and catalog_version: 1. Detail responses wrap the public DTO in data. Invalid filters return JSON 422; unknown/private/withdrawn slugs or photos return JSON 404. Requests are throttled to 60 per minute per client. API errors stay JSON even without an Accept header. Publication-dependent responses are no-store.

A listing includes stable ID/slug/kind/title, official LGU registry identity, category snapshot, description/address/barangay name, decimal coordinate strings, declared accuracy, accessibility, facilities, services, operating status and closure reason, hours, fees, public contact details, source provenance, approved version/time and licensed photo metadata/URLs. Null/empty fields mean not supplied. Review status means application approval by the authorized LGU role; it is not a claim of external accreditation.

Hours use local Philippine time, day 0 (Sunday) through 6 (Saturday), with opens/closes in HH:mm and same-day closing after opening. An omitted day has no provided schedule. Overnight schedules can be described in the listing text. Fees are PHP decimal strings with source/effective dates; empty fees do not mean free admission. Open/closed/seasonal states are independent of publication; approved closure notices remain public until explicitly withdrawn.

Registration references, creator/contributor IDs, review notes, draft/rejected versions, physical paths, original filenames and unpublished photos are excluded. Normal edits keep the previously approved snapshot visible until a new revision is approved. Deactivation, loss of organization verification, withdrawal or archive removes public access immediately.

No booking, payment or private operational API is provided.
