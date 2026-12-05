# NIR PSGC dataset: 30 September 2026

Source: Philippine Statistics Authority (PSA), [PSGC 3Q 2026 Publication Datafile](https://psa.gov.ph/system/files/scd/PSGC-3Q-2026-Publication-Datafile.xlsx), listed on the [official PSGC page](https://psa.gov.ph/classification/psgc). Data is as of **30 September 2026**; the release announcement is dated **12 October 2026**.

`nir-psgc-2026-09-30.csv` contains only NIR. Counts match both the workbook's National Summary and the [PSA online geographic summary](https://psa.gov.ph/classification/psgc/summary):

| Level        | Records |
| ------------ | ------: |
| Region       |       1 |
| Province     |       3 |
| City         |      19 |
| Municipality |      44 |
| Barangay     |   1,353 |
| Total        |   1,420 |

The original local workbook was found in Downloads under its official filename. A byte-for-byte copy is preserved in the git-ignored private archive `.local/provenance/psgc/2026-09-30/PSGC-3Q-2026-Publication-Datafile.xlsx`. Automated access to the official download encountered browser verification, so this extraction uses the existing local copy. The recorded checksum identifies that input; it is not a remote cryptographic attestation from PSA.

Original SHA-256: `8aad47f84e4f6317dc4222b9fe35d36b5d71f2b74ad8f0c7622289c131dc9a59`.

CSV SHA-256: `adad9cf36349374f71e46acc59bf9f7a453d2f42f6861c4c2696011e72cf3855`.

## Reproduce the extraction

Requires the existing PHP CLI with ZIP, SimpleXML and mbstring extensions. From the repository root:

```powershell
php scripts/extract-nir-psgc.php ".local/provenance/psgc/2026-09-30/PSGC-3Q-2026-Publication-Datafile.xlsx" "database/data/geography/nir-psgc-2026-09-30.csv"
```

The script does not connect to a database. It verifies the workbook publication date and column headers, selects ten-digit codes starting with `18` from worksheet `PSGC` (source rows 24828–26247), preserves source order, and maps the geographic levels and city classes to the importer's contract. Only whitespace at the edges of names is removed. All such changes are listed in `nir-psgc-2026-09-30.csv.provenance.json`.

Province parents are NIR (`1800000000`). LGU parents are the geographic province derived from the first five code digits; barangay parents are their LGU from the first seven digits. **Bacolod (`1830200000`) is explicitly associated geographically with Negros Occidental (`1804500000`) while retaining `highly_urbanized_city` and independent status `1`.** This geographic association confers no provincial editing authority. No provincial population counts are copied or recomputed.

The normalized CSV is UTF-8 without a BOM, has LF line endings, and uses the exact six-field import header. The script rejects duplicate codes, unknown classifications, missing parents, LGUs without barangays, geographic identity formulas, totals that disagree with the source summary, and overwriting an existing different CSV.

## Verification and import

On 23 November 2026 the complete non-fixture CSV was imported with the existing `PsgcImporter` into **discovernir_test**, within an outer transaction. The count report matched the table above, a second identical import was a no-op, and Bacolod's HUC status and geographic province were verified. All test geography writes were rolled back and zero remaining geography/import records were confirmed. The private report is `.local/provenance/psgc/2026-09-30/validation.json`.

The extraction has not been imported into the application database. To populate the geographic registry, follow the two concrete commands in [the import guide](../../../docs/psgc-import.md#run). A successful import does not activate organizations or grant access.

PSA is acknowledged as the source of the geographic codes and names. Keep the original workbook and accompanying provenance when distributing or reproducing this extraction.

## LGU boundaries for location pickers

`nir-lgu-boundaries.json` contains medium-resolution WGS84 city and municipality outlines for the 63 LGUs in the September 2026 registry. It keeps the GeoJSON geometry of each feature, keyed by its `adm3_psgc` code, from the three province files under `latest/geojson/provdists/medres` for PSGC parent codes `1804500000`, `1804600000`, and `1806100000`. [Pinned philippines-json-maps source](https://github.com/faeldon/philippines-json-maps/tree/680e32e62baeccbcd8845d3b1387bc67c1baf78a/latest/geojson/provdists/medres)

The outlines are simplified for display. Boundary data comes from the National Mapping and Resource Information Authority (NAMRIA) and Philippine Statistics Authority (PSA) via [OCHA Philippines COD-AB](https://data.humdata.org/dataset/cod-ab-phl), under [CC BY-IGO](https://creativecommons.org/licenses/by/3.0/igo/). The derived maps also carry the [upstream MIT license](nir-lgu-boundaries.LICENSE).

`scripts/build-nir-map.mjs` turns this file into the landing page atlas (`resources/js/lib/nir-map.ts`) and the LGU borders drawn over the satellite map (`resources/js/lib/nir-lgu-outlines.ts`, points snapped to 1/10,000 of a degree). Run `node scripts/build-nir-map.mjs` from the repository root after the boundaries change.
