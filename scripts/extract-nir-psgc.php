<?php

declare(strict_types=1);

// Normalize the reviewed September 2026 PSA workbook without connecting to a database.
if ($argc !== 3) {
    fwrite(STDERR, 'Usage: php scripts/extract-nir-psgc.php <original.xlsx> <output.csv>'.PHP_EOL);
    exit(1);
}

function psgcXml(ZipArchive $archive, string $entry): SimpleXMLElement
{
    $contents = $archive->getFromName($entry);
    if ($contents === false || str_contains(strtoupper($contents), '<!DOCTYPE')) {
        throw new RuntimeException('Missing or unsafe workbook XML: '.$entry);
    }
    $xml = simplexml_load_string($contents, SimpleXMLElement::class, LIBXML_NONET);
    if ($xml === false) {
        throw new RuntimeException('Invalid workbook XML: '.$entry);
    }

    return $xml;
}

function psgcCells(SimpleXMLElement $row, array $strings): array
{
    $values = [];
    foreach ($row->c as $cell) {
        $column = preg_replace('/[0-9]+/', '', (string) $cell['r']);
        $value = (string) $cell->v;
        $values[$column] = match ((string) $cell['t']) {
            's' => $strings[(int) $value] ?? throw new RuntimeException('Invalid shared string reference.'),
            'inlineStr' => implode('', array_map(fn ($text) => (string) $text, $cell->xpath('.//*[local-name()="t"]'))),
            default => $value,
        };
    }

    return $values;
}

try {
    $input = realpath($argv[1]);
    if ($input === false || ! is_file($input) || filesize($input) > 20 * 1024 * 1024) {
        throw new RuntimeException('Provide a readable PSA workbook of at most 20 MB.');
    }
    $archive = new ZipArchive;
    if ($archive->open($input, ZipArchive::RDONLY) !== true) {
        throw new RuntimeException('Input is not a readable XLSX workbook.');
    }
    $shared = psgcXml($archive, 'xl/sharedStrings.xml');
    $strings = [];
    foreach ($shared->si as $string) {
        $strings[] = implode('', array_map(fn ($text) => (string) $text, $string->xpath('.//*[local-name()="t"]')));
    }
    $targets = [];
    foreach (psgcXml($archive, 'xl/_rels/workbook.xml.rels')->Relationship as $relationship) {
        $targets[(string) $relationship['Id']] = (string) $relationship['Target'];
    }
    $sheets = [];
    foreach (psgcXml($archive, 'xl/workbook.xml')->sheets->sheet as $sheet) {
        $id = (string) $sheet->attributes('http://schemas.openxmlformats.org/officeDocument/2006/relationships')['id'];
        $target = $targets[$id] ?? throw new RuntimeException('Missing worksheet relationship.');
        $sheets[(string) $sheet['name']] = str_starts_with($target, '/') ? ltrim($target, '/') : 'xl/'.$target;
    }
    $metadata = psgcXml($archive, $sheets['Metadata']);
    $publicationDate = '';
    foreach ($metadata->sheetData->row as $row) {
        $cells = psgcCells($row, $strings);
        if (($cells['A'] ?? '') === 'Publication date:') {
            $publicationDate = trim($cells['B'] ?? '');
        }
    }
    if ($publicationDate !== '30 September 2026') {
        throw new RuntimeException('This conversion is reviewed for the 30 September 2026 publication only.');
    }
    $summary = null;
    foreach (psgcXml($archive, $sheets['National Summary'])->sheetData->row as $row) {
        $cells = psgcCells($row, $strings);
        if (($cells['A'] ?? '') === '1800000000') {
            $summary = ['province' => (int) $cells['D'], 'cities' => (int) $cells['E'], 'municipalities' => (int) $cells['F'], 'barangay' => (int) $cells['G']];
        }
    }
    if ($summary === null) {
        throw new RuntimeException('No NIR totals in the national summary.');
    }
    $worksheet = psgcXml($archive, $sheets['PSGC']);
    $header = psgcCells($worksheet->sheetData->row[0], $strings);
    foreach (['B' => '10-digit PSGC', 'C' => 'Name', 'E' => 'Geographic Level', 'G' => 'City Class'] as $column => $expected) {
        if (($header[$column] ?? '') !== $expected) {
            throw new RuntimeException('Unexpected PSGC worksheet columns.');
        }
    }
    $rows = [];
    $counts = ['region' => 0, 'province' => 0, 'lgu' => 0, 'barangay' => 0, 'cities' => 0, 'municipalities' => 0];
    $sourceRows = [];
    $trimmedNames = [];
    foreach ($worksheet->sheetData->row as $row) {
        $cells = psgcCells($row, $strings);
        $code = $cells['B'] ?? '';
        if (! str_starts_with($code, '18')) {
            continue;
        }
        if (preg_match('/^18[0-9]{8}$/D', $code) !== 1 || isset($rows['code:'.$code])) {
            throw new RuntimeException('Invalid or duplicate NIR code.');
        }
        foreach ($row->c as $cell) {
            if (isset($cell->f) && preg_match('/^[BCEG][0-9]+$/D', (string) $cell['r']) === 1) {
                throw new RuntimeException('Geographic identity cells must not contain formulas.');
            }
        }
        $level = match ($cells['E'] ?? '') {
            'Reg' => 'region', 'Prov' => 'province', 'City', 'Mun' => 'lgu', 'Bgy' => 'barangay',
            default => throw new RuntimeException('Unknown NIR geographic level.'),
        };
        $rawName = $cells['C'] ?? '';
        $name = trim($rawName);
        if ($name === '' || ! mb_check_encoding($name, 'UTF-8') || mb_strlen($name) > 255) {
            throw new RuntimeException('Invalid geographic name.');
        }
        if ($name !== $rawName) {
            $trimmedNames[] = ['code' => $code, 'source_row' => (int) $row['r'], 'original' => $rawName, 'normalized' => $name];
        }
        $parent = match ($level) {
            'region' => '', 'province' => '1800000000',
            'lgu' => $code === '1830200000' ? '1804500000' : substr($code, 0, 5).'00000',
            'barangay' => substr($code, 0, 7).'000',
        };
        $classification = '';
        $independent = '';
        if ($level === 'lgu') {
            $classification = ($cells['E'] === 'Mun') ? 'municipality' : match ($cells['G'] ?? '') {
                'CC' => 'component_city', 'HUC' => 'highly_urbanized_city', 'ICC' => 'independent_component_city',
                default => throw new RuntimeException('Unknown city classification.'),
            };
            $independent = in_array($classification, ['highly_urbanized_city', 'independent_component_city'], true) ? '1' : '0';
            $counts[$classification === 'municipality' ? 'municipalities' : 'cities']++;
        }
        $rows['code:'.$code] = [$level, $code, $name, $parent, $classification, $independent];
        $counts[$level]++;
        $sourceRows[] = (int) $row['r'];
    }
    $archive->close();
    if ($counts['region'] !== 1 || ! isset($rows['code:1800000000']) || $counts['province'] !== 3 || $counts['cities'] !== 19 || $counts['municipalities'] !== 44) {
        throw new RuntimeException('NIR coverage differs from the approved importer contract.');
    }
    foreach ($summary as $level => $count) {
        if ($counts[$level] !== $count) {
            throw new RuntimeException('Extracted totals disagree with the workbook national summary.');
        }
    }
    $childCounts = [];
    $provinceNames = [];
    foreach ($rows as [$level, $code, $name, $parent]) {
        if ($level === 'province') {
            $provinceNames[] = $name;
        }
        if ($level !== 'region') {
            $expected = match ($level) {
                'province' => 'region', 'lgu' => 'province', 'barangay' => 'lgu'
            };
            if (($rows['code:'.$parent][0] ?? null) !== $expected) {
                throw new RuntimeException('Missing or incorrectly typed geographic parent.');
            }
            $childCounts['code:'.$parent] = ($childCounts['code:'.$parent] ?? 0) + 1;
        }
    }
    sort($provinceNames);
    if ($provinceNames !== ['Negros Occidental', 'Negros Oriental', 'Siquijor']) {
        throw new RuntimeException('Unexpected provinces.');
    }
    foreach ($rows as [$level, $code]) {
        if ($level === 'lgu' && ($childCounts['code:'.$code] ?? 0) === 0) {
            throw new RuntimeException('An LGU has no barangays.');
        }
    }
    $bacolod = $rows['code:1830200000'] ?? [];
    if (($bacolod[2] ?? '') !== 'City of Bacolod' || $bacolod[3] !== '1804500000' || $bacolod[4] !== 'highly_urbanized_city' || $bacolod[5] !== '1') {
        throw new RuntimeException('Bacolod geographic association or independent HUC classification is incorrect.');
    }
    $outputDirectory = dirname($argv[2]);
    if (! is_dir($outputDirectory) && ! mkdir($outputDirectory, 0755, true)) {
        throw new RuntimeException('Unable to create the output directory.');
    }
    $stream = fopen('php://temp', 'w+b');
    fputcsv($stream, ['level', 'psgc_code', 'name', 'parent_code', 'classification', 'independent_admin_status'], ',', '"', '', "\n");
    foreach ($rows as $values) {
        fputcsv($stream, $values, ',', '"', '', "\n");
    }
    rewind($stream);
    $csv = stream_get_contents($stream);
    fclose($stream);
    if (file_exists($argv[2]) && file_get_contents($argv[2]) !== $csv) {
        throw new RuntimeException('Refusing to overwrite different existing output.');
    }
    if (file_put_contents($argv[2], $csv) !== strlen($csv)) {
        throw new RuntimeException('Unable to write the complete CSV.');
    }
    $provenance = [
        'publisher' => 'Philippine Statistics Authority (PSA)',
        'source_url' => 'https://psa.gov.ph/system/files/scd/PSGC-3Q-2026-Publication-Datafile.xlsx',
        'release_page' => 'https://psa.gov.ph/classification/psgc',
        'data_as_of' => '2026-09-30',
        'release_date' => '2026-10-12',
        'original_filename' => basename($input),
        'original_sha256' => hash_file('sha256', $input),
        'original_bytes' => filesize($input),
        'input_origin' => 'Existing local workbook in Downloads; official PSA listing checked. Automated download met browser verification. No byte-for-byte remote attestation.',
        'worksheet' => 'PSGC',
        'source_row_first' => min($sourceRows),
        'source_row_last' => max($sourceRows),
        'selection' => 'Ten-digit PSGC codes beginning 18; all selected rows retained in source order.',
        'hierarchy' => 'Province -> 1800000000. LGU -> first five code digits + 00000. Barangay -> first seven code digits + 000. Bacolod 1830200000 -> geographic Negros Occidental 1804500000, with independent HUC status retained.',
        'classification_mapping' => ['Mun' => 'municipality', 'CC' => 'component_city', 'HUC' => 'highly_urbanized_city', 'ICC' => 'independent_component_city'],
        'normalization' => 'Preserve ten-digit code strings and Unicode names; trim name edges only; blank classification/independence for non-LGUs; deterministic UTF-8 CSV without BOM, LF line endings.',
        'names_trimmed' => $trimmedNames,
        'counts' => $counts,
        'total_records' => count($rows),
        'national_summary_matches' => true,
        'normalized_filename' => basename($argv[2]),
        'normalized_sha256' => hash('sha256', $csv),
        'normalized_bytes' => strlen($csv),
    ];
    $json = json_encode($provenance, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n";
    if (file_put_contents($argv[2].'.provenance.json', $json) !== strlen($json)) {
        throw new RuntimeException('Unable to save extraction provenance.');
    }
    echo json_encode(['output' => $argv[2], 'counts' => $counts, 'total_records' => count($rows), 'sha256' => hash('sha256', $csv)], JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR).PHP_EOL;
} catch (Throwable $exception) {
    fwrite(STDERR, 'Extraction failed: '.$exception->getMessage().PHP_EOL);
    exit(1);
}
