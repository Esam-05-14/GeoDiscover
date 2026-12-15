<?php

use App\Http\Controllers\Auth\GoogleAuthController;
use Illuminate\Support\Facades\Route;

// Keep the React URLs while using web sessions for OAuth state and login.
Route::get('/api/auth/google/redirect', [GoogleAuthController::class, 'redirect']);
Route::get('/api/auth/google/callback', [GoogleAuthController::class, 'callback']);

Route::get('/', function () {
    return ['Laravel' => app()->version()];
});

require __DIR__.'/auth.php';
