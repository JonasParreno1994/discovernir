# Versioned NIR PSGC import

A NIR-only extraction of the PSA publication as of 30 September 2026 is now available in `database/data/geography/nir-psgc-2026-09-30.csv`. The source workbook was found in the local Downloads folder and archived with its checksum. The extraction has 1 region, 3 provinces, 19 cities, 44 municipalities and 1,353 barangays. Extracting the file does not populate the application database; run the import below to do that.

The original workbook, CSV checksum, normalization details and verification procedure are documented in [the prepared dataset guide](../database/data/geography/README.md). No geographic entries were manufactured. Import and idempotence were verified with the actual importer in the isolated PostgreSQL test database, then rolled back.

## Input contract

Keep the official PSA download, its original filename, release date, URL and SHA-256 in a private provenance archive. Normalize that selected release to UTF-8 CSV with this exact header:

```csv
level,psgc_code,name,parent_code,classification,independent_admin_status
```

Record the normalization procedure and original-file checksum alongside the normalized CSV. This command consumes the normalized contract, not arbitrary columns from a PSA workbook. Preserve both files so the conversion and import can be reproduced.

| Column                   | Contract                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| level                    | region, province, lgu or barangay                                                           |
| psgc_code                | Unique ten-digit string; retain leading zeroes                                              |
| name                     | Official UTF-8 name, at most 255 characters                                                 |
| parent_code              | Empty for region; region for province; geographic province for LGU; LGU for barangay        |
| classification           | LGU only: municipality, component_city, highly_urbanized_city or independent_component_city |
| independent_admin_status | LGU only: 1 for HUC/ICC, otherwise 0; empty for other levels                                |

Rows may be unordered. Include the NIR region, all three provinces, all 63 city/municipal LGUs and their barangays. Bacolod's geographic parent is Negros Occidental, while its classification is highly_urbanized_city and independent_admin_status is 1. Geographic association confers no provincial editing authority.

The importer validates one NIR region (1800000000), the province names, 19 cities and 44 municipalities, hierarchical references, code uniqueness, classification/independence consistency, and at least one barangay for every LGU. Totals follow the approved specification. A release that changes those assumptions requires a reviewed specification/importer update.

## Run

Back up the application database first. Replace every placeholder with the selected release's actual provenance:

```powershell
composer db:backup
php artisan nir:import-psgc "C:\path\nir-normalized.csv" --release=YYYY-MM-DD --source="https://psa.gov.ph/actual-release-page"
```

For the prepared September 2026 dataset, run these as two separate commands from `C:\discovernir`:

```powershell
composer db:backup
```

```powershell
php artisan nir:import-psgc "database/data/geography/nir-psgc-2026-09-30.csv" --release=2026-10-12 --source="https://psa.gov.ph/system/files/scd/PSGC-3Q-2026-Publication-Datafile.xlsx"
```

The data is as of 30 September 2026; PSA announced the release on 12 October 2026. The command records the latter as the release date.

The source must use HTTPS on psa.gov.ph or a PSA subdomain. A source URL alone is not a cryptographic attestation: the operator remains responsible for checking the original official download and normalization.

The entire bounded CSV snapshot is validated before writes. Its exact bytes are checksummed. A transaction and PostgreSQL advisory lock serialize imports. The geography_imports record stores release date, source URL, normalized checksum, row counts, fixture flag and import time. An identical release/checksum is a no-op; conflicting same-date content, older releases, silent removals and reparenting fail. New releases may update names/classifications without deleting organizations or changing participation. A reviewed migration is required for actual boundary changes.

The command prints a count report. Inspect Geography in the platform portal to review provenance, authority and participation separately. A successful import does not activate any office or grant anyone access.

## Fixtures and acceptance

--fixture works only in the testing environment and requires Synthetic names and codes beginning 99. Pest generates its own temporary CSVs and verifies success, idempotence, validation failures, provenance, rollback and preservation of organization links in discovernir_test. Never set the application environment to testing to import demo data into the application database.

The prepared official-publication extraction passed the importer's non-fixture validation and the real 3/19/44 count check in `discovernir_test`. Application-database import remains a separate step. The application does not claim that all 63 LGUs participate merely because their geographic records are imported.
