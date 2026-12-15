<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;

class GoogleAuthController extends Controller
{
    public function redirect()
    {
        return Socialite::driver('google')->redirect();
    }

    public function callback(Request $request): RedirectResponse
    {
        $frontend = config('app.frontend_url');
        $failure = $frontend.'/login?error=google_auth_failed';

        if ($request->has('error') || ! $request->filled('code')) {
            $request->session()->forget('state');

            return redirect($failure);
        }

        try {
            $profile = Socialite::driver('google')->user();
        } catch (InvalidStateException) {
            return redirect($frontend.'/login?error=google_session_expired');
        } catch (\Exception $exception) {
            // HTTP exception messages can contain authorization codes and tokens.
            Log::warning('Google sign-in failed', ['exception_type' => $exception::class]);

            return redirect($failure);
        }

        if (! $profile->getId() || ! $profile->getEmail() || ($profile->getRaw()['email_verified'] ?? false) !== true) {
            return redirect($failure);
        }

        $user = User::firstOrNew(['google_id' => $profile->getId()]);
        if (! $user->exists) {
            // Never silently link a different account by email alone.
            if (User::where('email', $profile->getEmail())->exists()) {
                return redirect($frontend.'/login?error=account_exists');
            }

            $user->email = $profile->getEmail();
            $user->email_verified_at = now();
            $user->name = $profile->getName() ?: $profile->getEmail();
        }

        $user->avatar = $profile->getAvatar();
        $user->save();

        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return redirect($frontend.'/map');
    }
}
