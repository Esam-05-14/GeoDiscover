<?php

namespace App\Support;

use Illuminate\Database\Connection;
use RuntimeException;

final class ImportGeoData
{
    private const TABLES = ['users', 'collections', 'saved_facts'];

    // Intended for small local datasets. Query builder preserves password hashes,
    // foreign keys, Google IDs and timestamps without firing Eloquent events.
    public function copy(Connection $source, Connection $target): array
    {
        $snapshot = $source->transaction(fn () => $this->rows($source));

        return $target->transaction(function () use ($snapshot, $target) {
            $existing = $this->rows($target);
            if ($existing === $snapshot) {
                return array_map('count', $snapshot);
            }

            if (array_filter($existing)) {
                throw new RuntimeException('Destination contains different data. No rows were changed.');
            }

            foreach ($snapshot as $table => $rows) {
                foreach (array_chunk($rows, 100) as $chunk) {
                    $target->table($table)->insert($chunk);
                }
            }

            if ($this->rows($target) !== $snapshot) {
                throw new RuntimeException('Verification failed. The import was rolled back.');
            }

            return array_map('count', $snapshot);
        });
    }

    private function rows(Connection $db): array
    {
        $result = [];
        foreach (self::TABLES as $table) {
            $result[$table] = [];
            foreach ($db->table($table)->orderBy('id')->get() as $row) {
                $values = (array) $row;
                ksort($values);
                if ($table === 'saved_facts') {
                    foreach (['latitude', 'longitude'] as $key) {
                        $values[$key] = sprintf('%.17g', $values[$key]);
                    }
                }
                $result[$table][] = $values;
            }
        }

        return $result;
    }
}
