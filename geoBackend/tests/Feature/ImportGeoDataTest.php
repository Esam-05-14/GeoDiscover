<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\ImportGeoData;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ImportGeoDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_import_preserves_accounts_links_and_coordinates_and_can_retry(): void
    {
        config(['database.connections.source' => [
            'driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '',
        ]]);
        $this->artisan('migrate', ['--database' => 'source'])->assertSuccessful();
        $source = DB::connection('source');
        $target = DB::connection();
        $source->table('users')->insert([
            'id' => 7, 'name' => 'Explorer', 'email' => 'explorer@example.org',
            'password' => 'already-hashed', 'google_id' => '123456789012345678901',
        ]);
        $source->table('collections')->insert(['id' => 12, 'user_id' => 7, 'title' => 'Budapest']);
        $source->table('saved_facts')->insert([
            'id' => 35, 'collection_id' => 12, 'user_id' => 7, 'city_name' => 'Budapest',
            'latitude' => '47.497912345678', 'longitude' => '19.040212345678',
            'fact_title' => 'Castle', 'fact_snippet' => 'Budai Vár', 'display_order' => 1,
            'photo_url' => str_repeat('a', 300),
        ]);

        $import = new ImportGeoData;
        $expected = ['users' => 1, 'collections' => 1, 'saved_facts' => 1];
        $this->assertSame($expected, $import->copy($source, $target));
        $this->assertSame($expected, $import->copy($source, $target));
        $this->assertSame('already-hashed', User::findOrFail(7)->password);
        $this->assertSame(47.497912345678, (float) $target->table('saved_facts')->value('latitude'));
        $this->assertDatabaseHas('saved_facts', ['id' => 35, 'collection_id' => 12, 'user_id' => 7]);

        $target->table('collections')->update(['title' => 'Local change']);
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('Destination contains different data');
        $import->copy($source, $target);
    }
}
