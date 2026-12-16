<?php

namespace Tests\Unit;

use App\Models\SavedFact;
use PHPUnit\Framework\TestCase;

class SavedFactTest extends TestCase
{
    public function test_fact_keeps_full_coordinates_and_ignores_client_supplied_primary_key(): void
    {
        $fact = new SavedFact(['id' => 999, 'latitude' => 47.497913, 'longitude' => 19.040236]);
        $this->assertNull($fact->getKey());
        $this->assertSame(47.497913, $fact->latitude);
        $this->assertSame(19.040236, $fact->longitude);
    }
}
