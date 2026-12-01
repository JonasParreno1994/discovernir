# DISCOVER NIR
## System Specification and Phase-by-Phase Implementation Roadmap

**Research title:** Explainable AI Framework for Data-Driven Smart Tourism and Attraction Management with Predictive Demand Analytics  
**Product name:** Discover NIR  
**Version:** 1.1 — 23 November 2026 (government office workflow clarified)  
**Target geography:** Negros Island Region (NIR), Philippines  
**Intended audience:** Dissertation researcher, development team, participating LGUs, tourism establishments, and evaluation panel  
**Status:** Proposed specification; not an assertion that agencies have approved or supplied data

**Owner-confirmed workflow, 23 November 2026:** NIR Tourism provisions Provincial Tourism accounts and approves LGU Tourism applications. LGUs edit their own tourism spots, enterprise directories and arrival records. Provincial and NIR Tourism review/approve submissions and view authorized reports; they do not edit the LGUs' underlying records. These are agreed requirements; see [the workflow review](../docs/tourism-role-workflow-review.md) for current implementation gaps.

---

## 1. Executive direction

Develop one regional smart-tourism platform serving the public and authorized NIR government and tourism-enterprise personnel. The platform shall integrate structured tourism datasets, public attraction discovery, multi-LGU attraction management, tourist demand forecasting, model explanations, and interpretable planning support. The dissertation's research contribution is the **evaluated explainable-AI framework**, not the mere presence of a website.

### 1.1 Regional coverage

The NIR consists of **Negros Occidental (including Bacolod City), Negros Oriental, and Siquijor**. The Philippine Statistics Authority (PSA) PSGC region page, as of 31 July 2025, reports **3 provinces, 19 cities, and 44 municipalities**, corresponding to **63 city/municipal LGUs**. Bacolod is a highly urbanized city: do not automatically place its administrative authority under the Negros Occidental provincial government. Geographically associate it with Negros Occidental for suitable regional reports while modeling its administrative relationship explicitly.

- Regional administration: 1 logical regional reporting/administration scope, subject to actual agency authorization.
- Provincial reporting scopes: 3.
- City/municipal management tenants: 63, enabled as participating LGUs are onboarded.
- Tourism establishments: many per LGU; accounts tied to verified organizational memberships.
- Research pilots: select a manageable number of participating LGUs across the three provinces; selection is subject to approvals and availability of usable historical data.
- **Coverage is an architectural capability; do not represent all 63 LGUs as onboarded without evidence.**

Authoritative references: [RA 12000](https://lawphil.net/statutes/repacts/ra2024/ra_12000_2024.html), [PSA NIR PSGC](https://psa.gov.ph/classification/psgc/provinces/1800000000), [PSA city listing](https://psa.gov.ph/classification/psgc/cities/1800000000), [PSA municipality listing](https://psa.gov.ph/classification/psgc/municipalities/1800000000).

### 1.2 Guiding principles

1. **LGU-owned operational records** with row-level authorization; never trust only frontend filters.
2. **Authoritative, traceable data** with source, date, metric definition, verification status, and quality flags.
3. **Reproducible AI** with stored datasets/splits/model versions/metrics and faithful explanations.
4. **Human decision authority**: forecasts and alerts are advisory, not autonomous management decisions.
5. **Privacy by design**: collect only necessary personal data, secure it, and use aggregate/de-identified data for research where possible.
6. **Accessible public portal**, mobile-responsive interfaces, and ordinary usable non-AI fallbacks.
7. **Incremental rollout**: build and verify the operational data pipeline before advanced AI.

---

## 2. Research alignment

### 2.1 Proposed general objective

Design, implement, and evaluate an explainable AI framework that integrates multi-LGU tourism information and supports data-driven attraction management through tourist demand forecasting, interpretable destination recommendations, and actionable analytical insights within the Negros Island Region.

### 2.2 Specific research objectives

1. Identify tourism data requirements, reporting practices, and decision needs of participating NIR tourism stakeholders.
2. Design a multi-LGU tourism data architecture that harmonizes attraction, enterprise, arrival, accommodation, event, and contextual data.
3. Develop a destination recommendation component using documented tourism and visitor-preference features.
4. Develop and compare tourist demand forecasting models against simple, appropriate baselines.
5. Integrate XAI methods producing faithful, understandable explanations of model outputs.
6. Design attraction-management decision indicators that combine validated data, forecasts, and transparent decision rules.
7. Evaluate prediction/recommendation quality, explanation usefulness, usability, and framework transferability across participating LGUs.

### 2.3 Research evidence to preserve

- Problem/requirements interview records and signed permissions.
- Data inventory, definitions, provenance and quality audit.
- Train/validation/test split protocols and leakage controls.
- Model experiment registry, reproducibility seeds, baseline comparisons, error metrics.
- Stakeholder evaluations of explanations and decision-making usefulness.
- Multi-LGU case-study results, limitations, and ethics documentation.

---

## 3. Product scope, users and access

### 3.1 Applications

**Public:** regional home, province/LGU directory, destination listings, attraction details, interactive map, tourism events, user preferences, recommendations, feedback, public advisories.

**LGU operations:** verified tourism office dashboard, attractions, enterprises, staff, events, visitor counts, imports, validation, reports, alerts.

**Regional/provincial oversight:** review, approval/rejection and reporting for submitted records within explicit region/province scope; compatible aggregated indicators, quality status and forecast summaries. LGUs edit their own records and supply requested corrections. Reviewers record separate decisions/reasons rather than editing an LGU's underlying content or arrival values.

**Research/AI:** controlled data extracts, training pipeline, model registry, forecasts, XAI reports, evaluation questionnaires, reproducibility export.

### 3.2 Role matrix (initial minimum)

| Role | Core scope | Allowed examples | Disallowed examples |
|---|---|---|---|
| Platform super admin | Technical platform | Provision organizations, manage system policies, audit infrastructure | Use unrestricted tourism data for unrelated purposes |
| NIR Tourism administrator | Explicitly authorized NIR government scope | Provision Provincial Tourism accounts; approve/reject LGU applications; independently review/approve tourism and arrival submissions; view regional reports | Edit LGU source content/values; approve own contributions |
| Provincial Tourism administrator | Explicitly assigned provincial scope | Independently review/approve tourism and arrival submissions; view provincial reports | Edit LGU source content/values; approve LGU account applications; access other provinces or independent-city records without explicit authority |
| Regional analyst | Authorized NIR aggregates | View approved regional aggregated stats and models | Approve accounts/submissions; edit LGU records |
| Provincial analyst | Authorized province aggregates | View approved provincial reports | Approve accounts/submissions; edit LGU records |
| City/municipal tourism admin | Own LGU | CRUD and directly publish office attractions; manage local enterprise directory; submit/correct arrivals; independent local review where assigned; manage office staff | Read private data of another LGU; approve their own contributions through independent review |
| LGU tourism staff | Assigned own LGU | Draft/update assigned records and submit reports | Grant themselves new roles |
| Enterprise owner/staff | Own verified enterprise | Update listing and submit relevant reports | Publish official LGU statistics |
| Tourist | Public/own profile | Browse, save preferences, submit feedback | Access private tourism operations |
| Approved researcher | Explicitly approved data scope | Access de-identified extracts and experiment logs | Download personal data or unrestricted source records |

All memberships and role assignments must have `organization_id`, optional `lgu_id`, status, approver, and audit metadata. Ensure a user's membership is checked for every relevant request. A user may have multiple legitimate memberships.

### 3.3 Important ownership rules

- Attractions belong to a managing LGU; enterprises belong to one verified organization and are linked to a location LGU.
- Approved LGUs may maintain their enterprise directories through explicit ownership or delegation. Preserve existing enterprise-owned organizations, records and optional accounts; do not silently transfer their private records.
- Provincial/NIR oversight permits scoped review/approval/rejection and reporting, not source editing. An LGU supplies amendments and audited corrections. Review metadata remains separate from its source record.
- Authorized reviewers may see submitted records; private unsubmitted drafts remain with their owning organization. Reviewers cannot approve their own contributions or submissions, even through another membership.
- Provincial and regional reports aggregate *permitted data* according to documented reporting authority.
- Cross-border attractions or tours need a normalized location and management model rather than duplicate records.
- Bacolod has an explicit city tenant and distinct authority classification.
- Do not infer that a public agency is a platform sponsor or data controller merely because it is represented in a geographic hierarchy.

### 3.4 Government office onboarding and oversight

**Confirmed requirements; partially implemented.** Scoped government review/report roles and public LGU applications with NIR approval are implemented. Explicit NIR bootstrap assignment, Provincial activation and LGU enterprise authoring remain pending. See [ADR-005](../docs/adr/ADR-005-government-office-oversight.md) for the owner decision of 23 November 2026 and [LGU applications](../docs/lgu-office-applications.md) for the implemented onboarding flow.

1. **NIR Tourism:** provision the trusted regional office and designated administrator through an audited process. This is the primary government administration workspace; technical platform permissions remain separate. Preserve the current administrator's credentials when assigning the government role.
2. **Provincial Tourism:** NIR Tourism provisions the designated account, assigns its province and provides secure activation/invitation. Provincial users cannot choose another province or elevate themselves through public registration.
3. **LGU registration:** offer a landing-page LGU application with province and city/municipality selectors from the official registry. Filter LGUs by province and validate the relationship on the server. Derive authorized scope and role from the reviewed application, never arbitrary client approval/role fields.
4. **Pending access:** verify the applicant's email and keep the application/membership pending until NIR approval. Email verification alone grants no tourism-office access. Pending, rejected or suspended applicants cannot manage/review operational records.
5. **NIR approval:** only authorized NIR Tourism administrators approve/reject LGU applications, recording actor, date and reason. Atomically create/reuse the office and approve the membership. Existing office claims and additional staff requests require review; do not create duplicate LGU offices or automatically elevate another claimant.
6. **LGU operations:** approved LGU Tourism maintains its own tourism spots, enterprise directory and arrival submissions/corrections. LGU admins can publish attractions directly for their office. Staff attraction submissions and other submissions follow their independent review workflows. Preserve validation, evidence, file checks, geographic scope and revision history.
7. **Oversight:** Provincial Tourism reviews/approves/rejects submissions and views authorized reports within its assigned provincial scope; NIR Tourism does so within its authorized regional scope. Neither edits LGU source records. Return requested amendments to the LGU with reasons. Define independent reviewer eligibility and approval routing explicitly; this decision does not require mandatory sequential Provincial-then-NIR approval for every submission.
8. **Boundaries:** recheck approved active memberships on every request. Preserve province-to-province and LGU-to-LGU isolation, compatible metric aggregation and audited corrections. Bacolod's geographic association does not grant provincial administrative authority; review/report access requires explicit authorization.

Acceptance must cover registration-to-NIR-approval, Provincial account activation, province/LGU mismatch rejection, duplicate claims, pending/suspended access denial, independent review, province/LGU isolation, and denied LGU source edits by NIR/Provincial reviewers. Reporting-only analysts retain their restrictions. The full public discovery portal/CMS remains Phase 5 scope.

---

## 4. Functional modules and priorities

**P0 — Essential foundation:** geographic registry; authentication; memberships; policies; audit trails; LGU onboarding; attraction categories/attractions; enterprise verification; arrival ingestion and metrics dictionary; public directory/maps; basic dashboard; backups.

**P1 — Dissertation-critical:** accommodation and weather data collection; dataset quality pipelines; forecasting baselines/advanced models; recommendation baseline; explanations; model evaluation; managerial indicators; stakeholder assessment.

**P2 — After research core:** reservations, payment integrations, itinerary builder, e-commerce, advanced messaging, large-scale enterprise inventory and automated API exchanges. P2 features must not block the dissertation.

### 4.1 Attraction management fields

Name, slug, official LGU, barangay, category, description, GPS coordinates, location accuracy, photos with licensing/ownership, accessibility, amenities, official fees (with effective dates), operating hours, contact links, operating/closure status, official verification state, carrying/operational threshold **only when documented**, and source provenance.

### 4.2 Arrival metric definition

Store the observation unit separately from the count: `unique_visitors`, `visits`, `accommodation_checkins`, `overnight_guests`, `tickets`, or other documented metric. Store the reporting period and aggregation grain. **Never sum unlike units or infer unique tourists from establishment check-ins.**

---

## 5. Technical architecture

### 5.1 Proposed stack

- **Frontend:** React + TypeScript, Inertia.js, responsive UI components.
- **Core backend:** Laravel (supported stable release chosen at project initialization), JSON APIs as needed, policies, queues, scheduler.
- **Operational DB:** PostgreSQL + PostGIS; migrations and seeders tracked in Git.
- **Cache/jobs:** Redis and queue workers.
- **ML service:** Python + FastAPI, scikit-learn; experiment-dependent SARIMA/SARIMAX, tree models, boosting; SHAP for compatible model families.
- **Map:** Leaflet + OpenStreetMap or other licensed tile provider respecting usage rules.
- **Deployment:** Dockerized services, HTTPS reverse proxy, environment secrets, scheduled backups.
- **Monitoring:** structured logs, exception reporting, health checks, audit events.

### 5.2 Service boundaries

```
Browser (Public / LGU / Province / Region)
                  |
       Laravel + React application
                  |
    +-------------+--------------+
    |             |              |
PostgreSQL     Redis jobs     Secure AI API
 + PostGIS                        |
    |                       Python models
    |                        + registry
    +---------- validated feature/data pipeline
```

Laravel is authoritative for identity, permissions, and operational records. The AI service consumes authorized, sanitized features and returns versioned predictions and explanations. Keep model execution separated from interactive page rendering.

### 5.3 Essential security controls

Use password hashing, MFA for privileged users where feasible, rate limiting, CSRF protection, policy-based authorization, signed file access, file type validation, encryption in transit, secrets management, immutable audit logging where practical, disaster recovery tests, retention/deletion procedures, incident handling, and consent/notice management as applicable. Evaluate compliance with Philippine RA 10173 and relevant agency policies; obtain appropriate ethics and data-sharing approval.

### 5.4 Data collection and forecasting flow

```text
Data Collection (tourist arrivals, accommodation data, and weather forecasts)
    → Validation and verification
    → Data Readiness
    → Tourist Demand Forecasting and backtesting
```

Collect accommodation data from authorized establishments or LGU tourism offices. Record completed-month totals by establishment and LGU. Use a consistent room-type breakdown wherever the source supports it.

In **LGU Tourism → History Accommodation Data**, authorized LGU staff download CSV templates and use **Upload and Submit** to send historical reports for verification. The same section gives authorized regional and provincial reviewers a queue scoped to the LGU offices they oversee.

| Accommodation data | Fields to collect |
| ------------------ | ----------------- |
| Room occupancy rate (%) | Occupied room-nights and available room-nights for the same reporting month and coverage |
| Guest room inventory | Room type and number of guest rooms per type, with the inventory effective date |
| Guest capacity | Maximum guests per room by room type, plus any effective dates for capacity changes |

Calculate occupancy as occupied room-nights divided by available room-nights, multiplied by 100. For LGU aggregates, sum the underlying room-nights across establishments with comparable coverage before calculating the rate. An unavailable or zero denominator produces an undefined rate. Calculate guest capacity by multiplying the number of rooms by the maximum guests per room for each room type, then summing across types using the inventory in effect. Preserve the source, collection date, date the data became available for use, reporting coverage, verification status and revision history. Mark missing submissions as unknown and flag changes in establishment coverage or reporting methods.

### 5.5 Weather data for tourist demand forecasting

Collect historical weather observations and archived weather forecasts for the pilot LGUs. Track the source, geographic coverage, observation or forecast valid period, and when each record became available. Preserve the original issue timestamp for each weather forecast and the timestamp of any revision.

Start with rainfall and temperature and join them to each LGU's arrival series using Philippine local dates. Use historical observations only after they became available. For target months, use only archived forecasts issued by the backtest cutoff and covering the relevant period. Keep unprovided weather values missing, including when the source does not cover the full forecast horizon.

---

## 6. Core database blueprint

### 6.1 Geography and tenancy

- `regions(id, psgc_code, name)`
- `provinces(id, region_id, psgc_code, name)`
- `lgus(id, province_id, psgc_code, name, classification, independent_admin_status, is_active)`
- `barangays(id, lgu_id, psgc_code, name)`
- `organizations(id, lgu_id nullable, organization_type, legal_name, verification_status)`
- `users(id, name, email, ...)`
- `organization_memberships(id, user_id, organization_id, role, approved_by, status)`
- `roles`, `permissions`, `audit_logs`

PSGC codes must be **strings**, preserve leading zeros where applicable, and be unique within their defined code scheme. Import codes from a version-stamped PSA data export; do not generate by incrementing IDs or scraping arbitrary lists. Track PSGC data release in the import record.

### 6.2 Tourism content

- `attraction_categories`, `attractions`, `attraction_images`, `attraction_amenities`, `attraction_hours`, `attraction_status_history`
- `enterprises`, `enterprise_categories`, `enterprise_services`, `enterprise_verifications`
- `tourism_events`, `public_advisories`
- `media_assets` with owner, rights/licensing and alt text

### 6.3 Statistics and provenance

- `data_sources(id, organization_id, source_type, document_ref, collected_at, authority_status)`
- `metric_definitions(id, code, unit, aggregation_rule, definition, version)`
- `arrival_observations(id, lgu_id, attraction_id nullable, enterprise_id nullable, metric_definition_id, period_start, period_end, grain, value, source_id, verification_status, quality_flags)`
- `ingestion_batches`, `ingestion_errors`, `quality_assessments`, `revision_history`

Recommended uniqueness strategy for reported figures: source + reporting entity + metric + period + revision. Support corrected data without silent overwrites.

### 6.4 Tourist and research/AI features

- `tourist_preference_profiles` (consent and minimal fields)
- `attraction_feedback` (moderation and privacy)
- `feature_datasets`, `dataset_versions`, `training_runs`, `model_versions`
- `forecast_runs`, `forecast_values`, `forecast_intervals`, `recommendation_results`
- `model_explanations`, `evaluation_runs`, `evaluation_metrics`, `model_monitoring_events`

Store explanation method, model version, feature values, output type, run time, uncertainty where possible, and applicable caveats. Do not store sensitive raw preferences longer than required.

### 6.5 Important database rules

- Foreign keys on all ownership and lookup relationships.
- Geospatial index for attraction coordinates; index `(lgu_id, period_start)` on observations.
- Transactions for multi-record imports; data-validation states (`draft`, `submitted`, `verified`, `rejected`, `corrected`).
- No user-provided `lgu_id` accepted for authorized writes without server-side membership verification.
- Prevent cross-tenant joins and unauthorized aggregate endpoints.

---

## 7. Phase-by-phase implementation plan

> **Workflow for every phase:** Inspect existing code → plan the smallest safe change → implement migrations/backend/policies → implement UI → add automated tests → manually verify → document → merge only when acceptance checks pass.

### PHASE 0 — Project audit and baseline (do before feature development)

**Goal:** Choose a stable starting point. This is especially important if reusing code from Discover Sipalay.

**Tasks**
1. Decide between a clean repository and a controlled fork of the existing project; do not copy production secrets or citizen data.
2. Inventory Laravel, React, PostgreSQL, routes, authentication, role packages, migrations, seeders, tests, maps, CMS, asset storage and deployment dependencies.
3. Create an architecture decision record (ADR) covering tenant strategy, AI boundary, use of existing code, and initial pilot scope.
4. Establish `.env.example`, Docker/dev environment, migrations, seeders, CI testing, linter, formatter, basic README, backup procedure.
5. Identify test fixtures and ensure dev/staging data are synthetic or expressly approved.

**Deliverables:** repository baseline, architecture audit, ADR-001, passing initial tests, `docs/phase-0-audit.md`.

**Acceptance:** fresh clone installs, initializes DB and passes health check; no keys or private production data committed.

**Codex prompt — Phase 0**

```text
Act as the senior Laravel/React/PostgreSQL architect for Discover NIR. First inspect the repository only; identify installed versions, routes, authentication, policies, migrations, existing tourism modules, tests, asset storage, and deployment configuration. Compare the current system to the attached Discover-NIR-System-Specification.md. Produce docs/phase-0-audit.md with (1) reusable modules, (2) missing capabilities, (3) multi-tenant security risks, (4) migration risks, (5) target architecture, and (6) an ordered implementation checklist. Do not modify production data, delete existing features, change .env secrets, or perform destructive migrations. If this is a new repository, scaffold only the minimum stable Laravel + React + PostgreSQL starter and document versions and install commands. Run available tests and report actual results.
```

### PHASE 1 — NIR geographic registry and tenant foundation

**Goal:** Represent the full NIR coverage while securely isolating each participating LGU.

**Tasks**
1. Create geographic tables for region, provinces, LGUs and barangays; model Bacolod as geographically associated but administratively independent.
2. Build versioned PSGC CSV importer and seed region/province/LGU entries; validate expected total of **3 provinces, 19 cities, 44 municipalities** against the selected PSGC release.
3. Create organizations and organization memberships; include verified status and active/inactive participation.
4. Introduce an `OrganizationContext`/tenant resolver bound to authenticated membership, not arbitrary request IDs.
5. Add Laravel policies, model scopes and negative authorization tests ensuring LGU A cannot access or update LGU B private records.
6. Create super-admin geographic registry UI and organization onboarding UI; show distinct geographical coverage and actual participating-LGU count.
7. Write tenancy ADR and data import provenance metadata.

**Deliverables:** migrations, PSA import command, seed report, tenant resolver, authorization tests, registry admin screens.

**Acceptance:** authorized users see only their assigned management data; a fresh DB loads validated NIR geography; no arbitrary `lgu_id` grants access.

**Codex prompt — Phase 1**

```text
Implement PHASE 1 only in the current Discover NIR repository, using Discover-NIR-System-Specification.md as the source of truth. Inspect existing files before changing code. Create the NIR geographic schema (region, provinces, LGUs, barangays) with versioned, reproducible PSA PSGC import support; model Bacolod as a highly urbanized city with independent administrative status. Build organizations, verified memberships, role assignments, a safe active-organization context, Laravel authorization policies, and admin UI for geography/organization onboarding. Include migrations, factories, seed validation, unit/feature tests, and API authorization tests proving that a user from LGU A cannot read/edit LGU B data. Preserve existing Discover Sipalay modules unless migration is explicitly required. Do not fabricate PSGC values or real organizations. If the official CSV is absent, implement a validated import contract and fixture tests, and report the missing dataset rather than invent records. Finish with changed files, run commands, test results, risks, and a Phase 1 acceptance checklist. Do not start Phase 2.
```

### PHASE 2 — Authentication, administrative shell, and permissions

**Goal:** Secure, usable portals for super admins, tourism offices, enterprise owners, and permitted analysts.

**Tasks:** implement login, reset, account status, role/membership invitation and approval, MFA strategy, dashboard navigation, authorized organization switcher, audit logs, policy-based route protection, standard error pages. Separate public, platform, LGU, enterprise and reporting layouts.

**Deliverables:** role-aware navigation, account lifecycle, auditing, authorization test suite, administrator manual.

**Acceptance:** unauthorized roles receive 403; a user with multiple memberships can explicitly switch only among their approved memberships; all sensitive changes are logged.

**Codex prompt — Phase 2**

```text
Implement Phase 2 only. Add robust authentication and membership-aware administrative layouts for platform, province/region analyst, LGU office, and enterprise accounts. Use server-enforced policies on every private route and action, login throttling, account lifecycle, audit logging and tests. Do not grant province or region accounts write access to subordinate LGUs by default. Preserve existing authorization tests and report all changes and tests.
```

### PHASE 3 — Attraction and enterprise management

**Goal:** Build reliable operational records that tourists can browse and LGUs can maintain.

**Tasks:** categories, attraction CRUD, geospatial coordinates, hours, facilities, rates, closure status, media rights, review/publication workflow, enterprise registration and verification, duplicate checks, photo upload validation, history and audit trail.

**Deliverables:** LGU attraction dashboard, enterprise dashboard, moderation queue, searchable public API.

**Acceptance:** LGU users manage only authorized listings; unverified enterprise edits cannot silently overwrite verified official information; public views expose only approved content.

**Codex prompt — Phase 3**

```text
Implement Phase 3 only: multi-tenant attraction and enterprise catalogs, moderation/verification workflow, file upload checks, geospatial fields, and public-approved listing API. Add form validation, audit history, CRUD tests, and cross-LGU isolation tests. Support existing categories and content where safe. Do not add online booking or payments.
```

### PHASE 4 — Tourism arrivals and data governance

**Goal:** Acquire defensible datasets for analytics rather than simply collect arbitrary numbers.

**Tasks**
1. Agree on metric definitions with pilot tourism offices.
2. Add period, grain, reporting unit, source agency, observation unit, verification and correction fields.
3. Create CSV/Excel template and secure import wizard with preview, rejection errors, idempotency and deduplication.
4. Provide data-quality dashboard: completeness, outliers, missing periods, contradictory sources, changes and provenance.
5. Build approved aggregated reports with caveats when series are incomparable.

**Deliverables:** arrivals module, data dictionary, source register, import template, reconciliation report.

**Acceptance:** imports can be reversed/reconciled; incompatible measures cannot be silently summed; every official count has a traceable source and verification status.

**Codex prompt — Phase 4**

```text
Implement Phase 4 only: standardized tourism-arrival metric definitions, provenance-aware observations, bulk import preview/validation, duplicate detection, review/approval and corrections. Build tenant-safe LGU reports and authorized aggregate views. Distinguish unique visitors from visits, accommodation check-ins, and tickets. Never sum incompatible reporting units. Include import fixtures, tests and documentation.
```

### PHASE 5 — Public regional discovery portal

**Goal:** A functional public website demonstrating regional geographic coverage.

**Tasks:** homepage CMS for header/footer/logo/banner and curated content; province/LGU pages; approved destination directory; searchable/filterable attractions; Leaflet map; accessibility and responsive layouts; SEO, image credit/source, events and public advisories.

**Deliverables:** public portal, site content manager, map, sitemap, accessible listing/detail pages.

**Acceptance:** pages work on mobile; no private records leak through search or map APIs; CMS content is reviewable, accessible and controlled.

**Codex prompt — Phase 5**

```text
Implement Phase 5 only: Discover NIR public portal with responsive homepage, searchable approved destinations, province/LGU hierarchy, interactive map, attraction detail pages, and admin-editable CMS for header, footer, logos and banners. Use the requested green, grey and yellow branding with accessible contrast. Do not publish draft/private data. Add tests and optimize geospatial queries.
```

### PHASE 6 — Recommendation research engine

**Goal:** Produce measurable, reproducible recommendations.

**Tasks:** define tourist preference schema and consent; form attraction feature vectors; implement a content-based baseline; optionally hybrid ranking where feedback density permits; record top-K recommendations, model version and input features; build offline evaluation with train/test separation and cold-start analysis.

**Deliverables:** recommender baseline, inference API, evaluation notebook/scripts, model registry entries.

**Acceptance:** meaningful baselines and documented ranking metrics (Precision@K, Recall@K, NDCG@K when labels support them); fall back to transparent rule/content recommendations when personalization data are insufficient.

**Codex prompt — Phase 6**

```text
Implement Phase 6 only. Build a privacy-conscious content-based destination recommender using verified attraction features and voluntary tourist preferences. Expose a versioned, authenticated internal inference API; add top-K ranking, explanations-ready feature logs, cold-start fallback, unit tests and offline evaluation scripts. Do not claim accuracy without held-out evaluation or invent feedback data.
```

### PHASE 7 — Tourist demand forecasting research engine

**Goal:** Forecast verified monthly LGU arrivals after Data Readiness, and evaluate whether accommodation data improves forecast accuracy.

**Tasks**
1. Start with LGU and metric combinations marked Ready for pilot backtesting by Arrival Data Readiness. The existing check requires 36 completed monthly periods of verified LGU-wide records for all visitor origins, with one observation per month and consistent metric definitions and reporting protocols. Review structural breaks and confirm there is enough history for the proposed horizon and backtest.
2. Choose a verified monthly arrival metric and forecast horizon per LGU. Align verified accommodation data to the same LGU and month. Check its coverage, completeness and reporting delays before using it.
3. Establish a seasonal-naïve baseline and compare at least one justified candidate, such as SARIMA/SARIMAX or a tree-based model. For LGUs with eligible accommodation data, compare the candidate with and without those features using the same backtest periods. Keep an arrivals-only approach available for LGUs with eligible arrival histories and insufficient accommodation data.
4. Use rolling-origin validation or a chronological holdout. At each forecast cutoff, use only data and revisions available at that time. Use lagged occupancy, room inventory or capacity values known at the cutoff, and eligible weather inputs. Exclude realized occupancy and observed weather from forecast months. Compare the candidate with and without weather inputs on the same eligible months to measure their contribution.
5. Report MAE, RMSE, MASE/WAPE when appropriate, naive baseline comparisons, prediction intervals where defensible.
6. Store model metadata, training data version, cutoffs and per-location eligibility.

**Deliverables:** verified accommodation inputs, scheduled training and inference service, model registry, backtests, metrics and uncertainty views.

**Acceptance:** Forecasts show the LGU, target metric and horizon. LGUs without eligible arrival data show the readiness reason. Backtest results show which accommodation inputs were used and whether they improved accuracy against the arrivals-only model.

**Tourist Forecasting Prompt — After Data Readiness**

```text
Implement Phase 7 of Discover NIR using the existing Arrival Data Readiness check. Run pilot backtests only for LGU and metric combinations with 36 completed months of verified LGU-wide, all-origin records, one record per month and consistent definitions and reporting protocols. Confirm that the series supports the chosen forecast horizon and backtest. Use Laravel to authorize data access and provide sanitized inputs to the internal FastAPI service.

Include accommodation data collection for Phase 7. Collect verified monthly occupied and available room-nights and guest room inventory by establishment and LGU. Record room type, room count by type, maximum guests per room and inventory effective dates. Derive occupancy rates from the room-night counts and guest capacity from the effective inventory. Retain source, coverage, availability dates and revisions. Treat missing submissions as unknown and calculate aggregate occupancy only from comparable room-night counts with a positive denominator.

Forecast the selected arrival metric with a seasonal-naïve baseline and at least one justified statistical or ML candidate. Use chronological backtesting. Compare the candidate using arrivals alone with the candidate using eligible accommodation features on identical backtest periods. Use only data available at each forecast cutoff, including lagged occupancy and room count and capacity values known at the cutoff. Use the arrivals-only approach when accommodation data is insufficient. Show the readiness reason when arrivals are insufficient.

Collect historical rainfall and temperature observations and archived weather forecasts for each pilot LGU. For every backtest cutoff, use only observations available by that time and target-period forecasts issued by that time. Compare the same model with and without weather on identical months where weather covers the relevant forecast period. Report missing weather coverage and retain the seasonal baseline.

Record the LGU, metric and unit, horizon, training cutoff, dataset and model versions, features used, backtest errors, and prediction intervals where supported. Label synthetic fixtures and their outputs for testing only. Add tests for readiness, reporting coverage, occupancy calculation, missing accommodation inputs and look-ahead leakage.
```

### PHASE 8 — Explainability and attraction decision support

**Goal:** Make recommendations and forecasts interpretable and operationally useful.

**Tasks:** choose compatible explanation methods for each model (e.g., transparent content-ranking factors; SHAP for suitable tree models; documented coefficient or decomposition explanations for other models), verify explanation fidelity/stability, construct human-readable summaries tied to actual feature attributions, show forecast uncertainty and model limitations, configurable verified capacity rules, and approval-based alerts.

**Deliverables:** XAI detail views, explanation logs, managerial dashboard, indicator definitions, explanation assessment instrument.

**Acceptance:** every explanation is traceable to the specific model output; alerts use defensible threshold inputs; no fabricated 'top three reasons' from an ungrounded text generator.

**Codex prompt — Phase 8**

```text
Implement Phase 8 only: explanation records and UI for recommendations and demand forecasts, linked to actual model versions, features and attributed contributions. Add verifiable rules-based attraction management alerts using documented thresholds and forecast uncertainty. Clearly label decisions as advisory, display missing or low-confidence evidence, add explanation reliability tests, and record analyst feedback. Do not generate unsupported reasons.
```

### PHASE 9 — Validation, research evaluation and pilot deployments

**Goal:** Evaluate the scientific framework and the deployed user experience.

**Tasks:** select authorized pilot LGUs with diversity in tourism context and data volume; confirm data sharing; pilot data ingestion; run chronological backtests, recommendation tests, explanation fidelity/comprehensibility assessment, usability/SUS or adapted validated instrument, task-based managerial evaluation, security testing and transferability analysis. Separate real vs simulated data in all reports.

**Deliverables:** ethics/data approvals, pilot records, experiment report, evaluation tables, stakeholder study, dissertation results draft.

**Acceptance:** reproducible quantitative results; documented limitations and failures; clear sample details; no claim of region-wide deployment without evidence.

**Codex prompt — Phase 9**

```text
Support Phase 9 only: add structured research evaluation exports, experiment registry and audit/reporting tools; create reproducible scripts for chronological forecasting evaluation, recommendation metrics, explanation assessment data and scoped pilot reports. Never invent study participants, consent, metrics or actual LGU adoption. Produce a pilot deployment checklist and actual passing/failing test results.
```

### PHASE 10 — Production hardening, documentation and handover

**Goal:** Prepare trustworthy, maintainable deployments and research artifacts.

**Tasks:** penetration/access-control testing, backup/restore drill, disaster recovery, telemetry, performance/load tests, accessible UI review, legal/privacy review, retention policy, user manuals, dataset dictionary, API docs, deployment architecture, source-code documentation, governance handover, model monitoring/retraining criteria and publication-ready experiment descriptions.

**Deliverables:** production runbook, LGU onboarding guide, deployment templates, manuals, security report, model cards, final research documentation.

**Acceptance:** clean deployment from documented steps; restoration test passes; roles and data exports rechecked; model results and associated limitations reproducible.

**Codex prompt — Phase 10**

```text
Implement Phase 10 hardening and handover only: test and document backup/restore, deployment, secrets handling, security policies, API contracts, accessibility, performance and incident response. Add model cards, experiment reproduction instructions, LGU onboarding guide and operations runbook. Run available checks and report actual results and unresolved blockers.
```

---

## 8. API route sketch (illustrative, not fixed)

```text
GET    /api/public/provinces
GET    /api/public/lgus?province_id=...
GET    /api/public/attractions?lgu_id=...&category=...
GET    /api/public/attractions/{slug}
GET    /api/public/attractions/map?bbox=...
GET    /api/public/events

GET    /api/admin/organizations/current
POST   /api/admin/organizations/switch
GET    /api/lgu/attractions
POST   /api/lgu/attractions
PATCH  /api/lgu/attractions/{id}
POST   /api/lgu/arrival-imports/preview
POST   /api/lgu/arrival-imports/commit
GET    /api/lgu/arrival-observations
GET    /api/reports/aggregates

POST   /api/ai/recommendations
POST   /api/ai/forecasts
GET    /api/ai/predictions/{id}/explanation
GET    /api/ai/models/{id}/metrics
```

Admin requests must authorize the active membership and verify that every referenced entity belongs to permitted scope. For background AI jobs, use signed/internal service authentication and enforce data-export boundaries.

---

## 9. UI page map

**Public:** `/`, `/destinations`, `/destinations/map`, `/destinations/{slug}`, `/provinces/{slug}`, `/lgus/{slug}`, `/events`, `/explore/recommendations`, `/privacy`, `/about`.

**Platform admin:** `/admin/dashboard`, `/admin/geography`, `/admin/organizations`, `/admin/memberships`, `/admin/cms`, `/admin/audits`, `/admin/data-quality`.

**LGU admin:** `/lgu/dashboard`, `/lgu/attractions`, `/lgu/enterprises`, `/lgu/arrivals`, `/lgu/imports`, `/lgu/events`, `/lgu/reports`, `/lgu/forecast`, `/lgu/alerts`, `/lgu/staff`.

**Enterprise:** `/enterprise/dashboard`, `/enterprise/profile`, `/enterprise/services`, `/enterprise/reporting`.

**Regional/provincial analyst:** `/analytics/overview`, `/analytics/regions`, `/analytics/provinces`, `/analytics/lgus`, `/analytics/forecast`, `/analytics/data-quality`.

**Research:** `/research/models`, `/research/experiments`, `/research/explanations`, `/research/evaluations` (approved researchers only).

---

## 10. Definition of done for each change

- [ ] Requirements and allowed data scope are explicit.
- [ ] Database migrations are forward-safe and reversible where practical.
- [ ] All writes and private reads have server-side authorization.
- [ ] Validation covers dates, counts, dimensions, files and geographic codes.
- [ ] Happy-path and denial-path automated tests exist.
- [ ] Data provenance and audit events are maintained.
- [ ] User-facing errors are helpful, not sensitive.
- [ ] Interfaces are responsive and accessible.
- [ ] Performance and N+1 query concerns considered.
- [ ] Documentation, screenshots and test logs updated.
- [ ] New AI outputs (if any) are model-versioned and evaluated.

---

## 11. Suggested first development sprint (start here)

**Day 1–2: Audit and repository baseline**
- Put this document in `docs/Discover-NIR-System-Specification.md`.
- In VS Code/Codex, run the **Phase 0 prompt** exactly once and review the resulting audit.
- Check Laravel/React and DB versions; commit a clean baseline after reviewing secrets.

**Day 3–5: Geography and tenancy schema**
- Import official PSA PSGC release data; write import command and integrity tests.
- Add `organizations`, `organization_memberships`, LGU management boundaries.
- Add unit tests for all expected geographic totals and explicit Bacolod classification.

**Day 6–8: Authorization and administrative interfaces**
- Implement tenancy resolution, organization selector and authorizations.
- Verify forbidden reads/writes across two synthetic LGU tenants.

**Day 9–10: Review gate**
- Check migrations, feature tests, UI, audit logs and real PSGC import provenance.
- Document what passed, what failed and what remains blocked before Phase 2.

**Note:** Sprint days are a planning sequence, not a promised delivery time. Adjust to available manpower and approvals.

### Copy-ready master instruction for Codex

```text
You are developing Discover NIR for a Doctor in Information Technology dissertation titled "Explainable AI Framework for Data-Driven Smart Tourism and Attraction Management with Predictive Demand Analytics." Follow docs/Discover-NIR-System-Specification.md as the authoritative product specification. This is a NIR-wide multi-LGU application designed for 63 city/municipal LGUs, with regional and provincial aggregate reporting and independent Bacolod administrative authority. Work one phase at a time, starting with Phase 0. Before implementation, inspect the actual repository and describe how existing modules will be preserved and adapted. Never make destructive migrations, overwrite production data, add unapproved external services, invent tourism statistics, or claim untested AI results. Enforce LGU isolation in Laravel policies and database queries, include repeatable migrations/tests, and clearly report commands executed, test outcomes, modified files, and remaining risks. Stop after completing the requested phase and wait for approval to proceed to the next phase.
```

---

## 12. Immediate decisions checklist

- [x] Government workflow confirmed by the owner on 23 November 2026: NIR provisions Provincial accounts and approves LGU applications; LGUs edit their records; Provincial/NIR offices review/approve and report within explicit scope. Implementation remains pending.
- [ ] New clean repository or controlled fork of Discover Sipalay?
- [ ] Which pilot LGUs will authorize data provision?
- [ ] Who may administratively view regional and provincial aggregated information?
- [ ] Which exact arrival metric and frequency are consistently available?
- [ ] Which office/organization has authority to verify an attraction?
- [ ] Which data may legally be displayed publicly or included in research?
- [ ] Which languages and accessibility requirements are priority?
- [ ] Which model targets and baseline metrics will be frozen before experiments?

**Recommended default:** begin with a clean `discover-nir` repository unless the audit proves that the existing Discover Sipalay code can be converted without a high risk of tenant leakage, destructive schema changes, or substantial technical debt. Reuse working patterns/components where permissible rather than duplicating private data.

---

## 13. Official references and verification

1. Republic Act No. 12000, *Negros Island Region Act* (2024): https://lawphil.net/statutes/repacts/ra2024/ra_12000_2024.html
2. Philippine Statistics Authority, PSGC NIR region overview: https://psa.gov.ph/classification/psgc/provinces/1800000000
3. PSA, NIR cities: https://psa.gov.ph/classification/psgc/cities/1800000000
4. PSA, NIR municipalities: https://psa.gov.ph/classification/psgc/municipalities/1800000000

**Specification status:** This file sets implementation direction, not evidence of ethics approval, data-sharing agreements, functional deployment, or trained/validated models. Update the specification, version number, and research protocol whenever assumptions change.
