# Synthetic arrival import fixtures

All CSVs here are artificial and are used only with the guarded discovernir_test database. They are not NIR statistics and contain no real people, agencies, PSGC values or establishment claims.

- valid.csv: three different observation units for one synthetic LGU period; they must remain separate.
- invalid.csv: incomplete month, unsupported metric and fractional count; preview errors must block the entire commit.
- duplicates.csv: competing figures for the same entity/metric/period; no silent overwrite.

Tests add generated files for BOM exports, stale previews, formulas, malformed headers, row/file limits and cross-tenant attempts. The authenticated CSV template is header-only so users do not mistake example counts for real records.
