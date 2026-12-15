<?php

namespace Tests\Feature;

use App\Models\User;
use GuzzleHttp\Client;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\GoogleProvider;
use Tests\TestCase;

class GoogleLoginTest extends TestCase
{
    use RefreshDatabase;

    private const CALLBACK = '/api/auth/google/callback';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'app.frontend_url' => 'http://localhost:5173',
            'sanctum.stateful' => ['localhost:5173'],
            'services.google' => [
                'client_id' => 'test',
                'client_secret' => 'fake',
                'redirect' => 'http://localhost:8000'.self::CALLBACK,
            ],
        ]);
    }

    private function simulateGoogle(bool $verified = true): void
    {
        $handler = new MockHandler([
            new Response(200, [], '{"access_token":"fake"}'),
            new Response(200, [], json_encode([
                'sub' => '12345',
                'email' => 'geo@example.com',
                'email_verified' => $verified,
                'name' => 'Geo',
            ])),
        ]);
        Socialite::extend('google', fn () => Socialite::buildProvider(
            GoogleProvider::class, config('services.google')
        )->setHttpClient(new Client(['handler' => $handler])));
    }

    public function test_redirect_uses_the_configured_callback_and_session_state(): void
    {
        $response = $this->get('/api/auth/google/redirect');
        $response->assertRedirect()->assertSessionHas('state');
        parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $params);
        $this->assertSame(config('services.google.redirect'), $params['redirect_uri']);
        $this->assertSame(session('state'), $params['state']);
    }

    public function test_google_creates_a_user_and_sanctum_reads_the_session(): void
    {
        $this->simulateGoogle();
        $response = $this->withSession(['state' => 'ok'])->get(self::CALLBACK.'?code=test&state=ok');
        $response->assertRedirect('http://localhost:5173/map');
        $user = User::sole();
        $this->assertSame('12345', $user->google_id);
        $this->assertNotNull($user->email_verified_at);
        $this->assertAuthenticatedAs($user);

        Auth::forgetGuards();
        $cookie = $response->getCookie(config('session.cookie'));
        $this->withCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('Origin', 'http://localhost:5173')
            ->get('/api/user', ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('id', $user->id);
    }

    public function test_existing_google_user_can_return(): void
    {
        $user = User::factory()->create(['google_id' => '12345', 'email' => 'geo@example.com']);
        $this->simulateGoogle();
        $this->withSession(['state' => 'ok'])->get(self::CALLBACK.'?code=test&state=ok')
            ->assertRedirect('http://localhost:5173/map');
        $this->assertAuthenticatedAs($user);
        $this->assertDatabaseCount('users', 1);
    }

    public function test_invalid_state_is_rejected(): void
    {
        $this->simulateGoogle();
        $this->withSession(['state' => 'ok'])->get(self::CALLBACK.'?code=test&state=wrong')
            ->assertRedirect('http://localhost:5173/login?error=google_session_expired');
        $this->assertGuest();
    }

    public function test_unverified_email_is_rejected(): void
    {
        $this->simulateGoogle(false);
        $this->withSession(['state' => 'ok'])->get(self::CALLBACK.'?code=test&state=ok')
            ->assertRedirect('http://localhost:5173/login?error=google_auth_failed');
        $this->assertGuest();
    }

    public function test_password_account_is_not_silently_linked(): void
    {
        User::factory()->create(['email' => 'geo@example.com']);
        $this->simulateGoogle();
        $this->withSession(['state' => 'ok'])->get(self::CALLBACK.'?code=test&state=ok')
            ->assertRedirect('http://localhost:5173/login?error=account_exists');
        $this->assertGuest();
    }
}
