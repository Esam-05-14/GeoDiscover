<?php

use App\Support\ImportGeoData;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Symfony\Component\Process\Process;

if (PHP_SAPI !== 'cli') {
    exit(1);
}

chdir(__DIR__);
require 'vendor/autoload.php';

function stopSetup(string $message): never
{
    fwrite(STDERR, $message.PHP_EOL);
    exit(1);
}

if (! is_file('.env') || is_file('bootstrap/cache/config.php')) {
    stopSetup('Create .env first and clear cached config with php artisan config:clear.');
}

$original = file_get_contents('.env');
$settings = Dotenv\Dotenv::parse($original);
if (! in_array($settings['DB_CONNECTION'] ?? '', ['sqlite', 'mysql'], true)
    || ! empty($settings['DB_URL']) || ! empty($settings['DB_SOCKET'])
    || ! empty($settings['DB_DATABASE']) && ! in_array($settings['DB_DATABASE'], ['geodiscover', 'database/database.sqlite'], true)) {
    stopSetup('Expected the default local SQLite database or the GeoDiscover MySQL setup.');
}

$import = $settings['DB_CONNECTION'] === 'sqlite';
if ($import && ! is_file('database/database.sqlite')) {
    stopSetup('SQLite source file is missing.');
}
if (! extension_loaded('pdo_mysql') || ($import && ! extension_loaded('pdo_sqlite'))) {
    stopSetup('Enable the required PHP PDO drivers.');
}

umask(0077);
$secrets = '.env.mysql-local';
if (! is_file($secrets)) {
    if (! $import && ! empty($settings['DB_PASSWORD'])) {
        stopSetup('Existing MySQL settings found. Restore .env.mysql-local before continuing.');
    }
    $keys = 'GEO_MYSQL_PASSWORD='.bin2hex(random_bytes(32)).PHP_EOL
        .'GEO_MYSQL_ROOT_PASSWORD='.bin2hex(random_bytes(32)).PHP_EOL;
    if (file_put_contents($secrets, $keys, LOCK_EX) !== strlen($keys)) {
        stopSetup('Could not save local MySQL credentials.');
    }
}

$credentials = Dotenv\Dotenv::parse(file_get_contents($secrets));
$password = $credentials['GEO_MYSQL_PASSWORD'] ?? '';
if (! preg_match('/^[a-f0-9]{64}$/D', $password)) {
    stopSetup('Invalid local MySQL credentials.');
}

$database = [
    'DB_CONNECTION' => 'mysql', 'DB_HOST' => '127.0.0.1', 'DB_PORT' => '3307',
    'DB_DATABASE' => 'geodiscover', 'DB_USERNAME' => 'geo', 'DB_PASSWORD' => $password,
];

if (! $import) {
    foreach ($database as $key => $value) {
        if (($settings[$key] ?? '') !== $value && ! ($key === 'DB_PASSWORD' && empty($settings[$key]))) {
            stopSetup('Refusing to overwrite an unrelated MySQL configuration.');
        }
    }
}

$compose = new Process(['docker', 'compose', '--env-file', $secrets, '-f', 'compose.mysql.yaml',
    'up', '-d', '--wait', '--wait-timeout', '150'], __DIR__, $credentials);
$compose->setTimeout(600);
$compose->run(fn ($type, $buffer) => fwrite(STDERR, $buffer));
if (! $compose->isSuccessful()) {
    stopSetup('MySQL did not start. Laravel configuration is unchanged.');
}

$app = require 'bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
config([
    'database.default' => 'mysql',
    'database.connections.mysql.url' => null,
    'database.connections.mysql.host' => $database['DB_HOST'],
    'database.connections.mysql.port' => $database['DB_PORT'],
    'database.connections.mysql.database' => $database['DB_DATABASE'],
    'database.connections.mysql.username' => $database['DB_USERNAME'],
    'database.connections.mysql.password' => $password,
    'database.connections.mysql.unix_socket' => '',
    'database.connections.sqlite.database' => database_path('database.sqlite'),
    'database.connections.sqlite.url' => null,
]);

try {
    if (Artisan::call('migrate', ['--database' => 'mysql', '--force' => true]) !== 0) {
        stopSetup('MySQL migrations failed. Check the Laravel logs.');
    }
    if ($import) {
        $source = DB::connection('sqlite');
        $source->statement('PRAGMA query_only = ON');
        $counts = (new ImportGeoData)->copy($source, DB::connection('mysql'));
        echo 'Verified '.json_encode($counts).PHP_EOL;
    }
} catch (Throwable $e) {
    // Database exceptions may include private row values.
    stopSetup('Migration/import stopped ('.$e::class.', code '.$e->getCode().'). Check the destination schema and data. Laravel configuration is unchanged.');
}

$updated = $original;
foreach ($database as $key => $value) {
    $pattern = '/^'.preg_quote($key, '/').'=[^\r\n]*/m';
    if (preg_match($pattern, $updated)) {
        $updated = preg_replace($pattern, "$key=$value", $updated);
    } else {
        $updated = rtrim($updated, "\r\n").PHP_EOL."$key=$value".PHP_EOL;
    }
}
if ($updated !== $original) {
    $tmp = '.env.switch-'.bin2hex(random_bytes(8));
    if (file_get_contents('.env') !== $original || file_put_contents($tmp, $updated) !== strlen($updated)
        || ! rename($tmp, '.env')) {
        stopSetup('Could not switch .env safely. Stop Laravel and retry.');
    }
}
echo 'MySQL is ready. Restart Laravel and sign in again.'.PHP_EOL;
