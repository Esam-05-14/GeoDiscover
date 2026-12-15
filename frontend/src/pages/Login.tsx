import { useState } from 'react';
import { isAxiosError } from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Globe, Map as MapIcon, Mail, Lock, Eye, Check, User, Compass, Loader2 } from 'lucide-react';

export default function Login({ registering = false }: { registering?: boolean }) {
    const [name, setName] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [error, setError] = useState<string>('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { login, register } = useAuth();
    const navigate = useNavigate();

    // Standard Email/Password Login
    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (registering && password !== confirmation) {
            setError('The passwords do not match.');
            return;
        }
        setError('');
        setIsSubmitting(true);
        try {
            if (registering) {
                await register(name.trim(), email.trim().toLowerCase(), password, confirmation);
            } else {
                await login(email.trim().toLowerCase(), password);
            }
            navigate('/map', { replace: true });
        } catch (err) {
            if (isAxiosError(err) && err.response?.status === 422) {
                const errors: Record<string, string[]> = err.response.data.errors ?? {};
                setError(Object.values(errors).flat().join(' ') || 'Check your details and try again.');
            } else {
                setError('Could not complete the request. Refresh the page and try again.');
            }
            setIsSubmitting(false);
        }
    };

    // Google OAuth Integration trigger
    const handleGoogleLogin = () => {
        // In a Laravel Sanctum + Socialite setup, you redirect the window
        // directly to the backend route that initiates the Google OAuth flow.
        // Once authenticated, Laravel will redirect back to your frontend URL.
        window.location.href = 'http://localhost:8000/api/auth/google/redirect';
    };

    return (
        <div className="flex h-screen bg-[#0D1B2A] overflow-hidden font-sans">

            {/* LEFT: Map Hero */}
            <div className="map-hero relative flex-1 hidden md:flex flex-col justify-between p-10 lg:p-14 overflow-hidden">

                {/* Floating Map Pins */}
                <div className="landing-pin z-10" style={{ top: '35%', left: '38%' }}>
                    <div className="w-3 h-3 bg-[#C9A84C] rounded-full shadow-[0_0_0_3px_rgba(201,168,76,0.3),_0_0_12px_rgba(201,168,76,0.5)]"></div>
                    <div className="w-px h-5 bg-gradient-to-b from-[#C9A84C] to-transparent"></div>
                    <div className="bg-[#0D1B2A]/85 border border-[#C9A84C]/40 text-[#F5EDD6] text-[0.65rem] px-2 py-0.5 rounded-sm tracking-wide mt-1 whitespace-nowrap">Paris, FR</div>
                </div>
                <div className="landing-pin z-10" style={{ top: '55%', left: '62%' }}>
                    <div className="w-3 h-3 bg-[#C9A84C] rounded-full shadow-[0_0_0_3px_rgba(201,168,76,0.3),_0_0_12px_rgba(201,168,76,0.5)]"></div>
                    <div className="w-px h-5 bg-gradient-to-b from-[#C9A84C] to-transparent"></div>
                    <div className="bg-[#0D1B2A]/85 border border-[#C9A84C]/40 text-[#F5EDD6] text-[0.65rem] px-2 py-0.5 rounded-sm tracking-wide mt-1 whitespace-nowrap">Istanbul, TR</div>
                </div>
                <div className="landing-pin z-10" style={{ top: '25%', left: '20%' }}>
                    <div className="w-3 h-3 bg-[#C9A84C] rounded-full shadow-[0_0_0_3px_rgba(201,168,76,0.3),_0_0_12px_rgba(201,168,76,0.5)]"></div>
                    <div className="w-px h-5 bg-gradient-to-b from-[#C9A84C] to-transparent"></div>
                    <div className="bg-[#0D1B2A]/85 border border-[#C9A84C]/40 text-[#F5EDD6] text-[0.65rem] px-2 py-0.5 rounded-sm tracking-wide mt-1 whitespace-nowrap">New York, US</div>
                </div>
                <div className="landing-pin z-10" style={{ top: '65%', left: '80%' }}>
                    <div className="w-3 h-3 bg-[#C9A84C] rounded-full shadow-[0_0_0_3px_rgba(201,168,76,0.3),_0_0_12px_rgba(201,168,76,0.5)]"></div>
                    <div className="w-px h-5 bg-gradient-to-b from-[#C9A84C] to-transparent"></div>
                    <div className="bg-[#0D1B2A]/85 border border-[#C9A84C]/40 text-[#F5EDD6] text-[0.65rem] px-2 py-0.5 rounded-sm tracking-wide mt-1 whitespace-nowrap">Tokyo, JP</div>
                </div>

                {/* Content over map */}
                <div className="relative z-20">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-8 h-8 rounded-full border border-yellow-500/50 flex items-center justify-center">
                            <Globe size={16} className="text-[#C9A84C]" />
                        </div>
                        <span className="font-serif text-[#F5EDD6] tracking-[0.25em] text-sm uppercase">GeoDiscover</span>
                    </div>
                    <div className="h-px w-24 bg-gradient-to-r from-transparent via-[#C9A84C] to-transparent mt-3 mb-6 opacity-50"></div>
                    <div className="text-[0.6rem] tracking-[0.15em] text-[#C9A84C]/50 uppercase mb-1">48°51′N · 2°21′E</div>
                </div>

                <div className="relative z-20 max-w-lg">
                    <h1 className="font-serif text-5xl lg:text-6xl xl:text-7xl leading-none mb-6 text-[#F5EDD6]">
                        The World<br/>
                        <em className="italic text-[#C9A84C]">Awaits</em><br/>
                        Your Curiosity
                    </h1>
                    <p className="text-base leading-relaxed mb-8 max-w-sm text-[#F5EDD6]/65">
                        Click any city. Uncover centuries of history, culture, and geographical wonder. Curate your discoveries into personal collections.
                    </p>

                    {/* Stats row */}
                    <div className="flex gap-8">
                        <div>
                            <div className="font-serif text-2xl text-[#C9A84C]">12,000+</div>
                            <div className="text-xs tracking-widest uppercase text-[#F5EDD6]/45">Cities Mapped</div>
                        </div>
                        <div className="w-px bg-gradient-to-b from-transparent via-[#C9A84C]/70 to-transparent"></div>
                        <div>
                            <div className="font-serif text-2xl text-[#C9A84C]">840K</div>
                            <div className="text-xs tracking-widest uppercase text-[#F5EDD6]/45">Facts Discovered</div>
                        </div>
                        <div className="w-px bg-gradient-to-b from-transparent via-[#C9A84C]/70 to-transparent"></div>
                        <div>
                            <div className="font-serif text-2xl text-[#C9A84C]">95</div>
                            <div className="text-xs tracking-widest uppercase text-[#F5EDD6]/45">Countries</div>
                        </div>
                    </div>
                </div>

                {/* Bottom geo decoration */}
                <div className="relative z-20 flex items-center gap-4">
                    <div className="text-[0.6rem] tracking-[0.15em] text-[#C9A84C]/50 uppercase">Interactive World Atlas</div>
                    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C9A84C] to-transparent opacity-30"></div>
                    <div className="text-[0.6rem] tracking-[0.15em] text-[#C9A84C]/50 uppercase">Est. 2024</div>
                </div>
            </div>

            {/* Vertical divider */}
            <div className="w-px hidden lg:block bg-gradient-to-b from-transparent via-[#C9A84C] to-transparent opacity-30 z-30"></div>

            {/* RIGHT: Login Panel */}
            <div className="right-panel-bg relative w-full md:w-[440px] xl:w-[480px] flex flex-col items-center px-6 py-8 sm:px-10 xl:px-14 overflow-y-auto overflow-x-hidden">

                {/* Decorative Elements */}
                <Compass size={80} className="absolute top-8 right-8 text-[#C9A84C] opacity-5 pointer-events-none" />
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-64 h-64 rounded-full border border-yellow-800/20 pointer-events-none"></div>
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-96 h-96 rounded-full border border-yellow-800/10 pointer-events-none"></div>

                <div className="relative z-10 w-full max-w-sm my-auto shrink-0">
                    {/* Header */}
                    <div className="text-center mb-10">
                        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full border border-[#C9A84C]/40 bg-[#C9A84C]/10 mb-5">
                            <MapIcon size={24} className="text-[#C9A84C]" />
                        </div>
                        <h2 className="font-serif text-3xl mb-2 text-[#F5EDD6]">{registering ? 'Create an account' : 'Welcome Back'}</h2>
                        <p className="text-sm text-[#F5EDD6]/45">{registering ? 'Save your discoveries in personal collections.' : 'Sign in to continue your journey'}</p>
                        <div className="h-px w-16 mx-auto mt-4 bg-gradient-to-r from-transparent via-[#C9A84C] to-transparent opacity-50"></div>
                    </div>

                    {/* Error Banner */}
                    {error && (
                        <div role="alert" className="mb-6 rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-sm text-red-300 text-center animate-in fade-in slide-in-from-top-2">
                            {error}
                        </div>
                    )}

                    {/* Login Form */}
                    <form onSubmit={handleSubmit} className="bg-[#F5EDD6]/[0.04] backdrop-blur-xl border border-[#C9A84C]/20 shadow-[0_32px_80px_rgba(0,0,0,0.5),_inset_0_1px_0_rgba(201,168,76,0.15)] rounded-2xl p-8 mb-6">
                        <div className="space-y-5">
                            {registering && (
                            <div>
                                <label htmlFor="name" className="block text-xs tracking-widest uppercase mb-2 text-[#F5EDD6]/50">Full name</label>
                                <div className="relative">
                                    <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C9A84C]/50" />
                                    <input
                                        id="name" name="name" autoComplete="name" type="text" maxLength={255}
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Your name"
                                        required
                                        className="w-full bg-[#0D1B2A]/60 border border-[#C9A84C]/25 text-[#F5EDD6] rounded-lg pl-10 pr-4 py-3 text-sm outline-none focus:border-[#C9A84C] focus:bg-[#0D1B2A]/80 focus:shadow-[0_0_0_3px_rgba(201,168,76,0.12)] transition-all placeholder:text-[#F5EDD6]/35"
                                    />
                                </div>
                            </div>
                            )}
                            {/* Email */}
                            <div>
                                <label htmlFor="email" className="block text-xs tracking-widest uppercase mb-2 text-[#F5EDD6]/50">Email Address</label>
                                <div className="relative">
                                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C9A84C]/50" />
                                    <input
                                        id="email" name="email" autoComplete="email" type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="explorer@geodiscover.com"
                                        required
                                        className="w-full bg-[#0D1B2A]/60 border border-[#C9A84C]/25 text-[#F5EDD6] rounded-lg pl-10 pr-4 py-3 text-sm outline-none focus:border-[#C9A84C] focus:bg-[#0D1B2A]/80 focus:shadow-[0_0_0_3px_rgba(201,168,76,0.12)] transition-all placeholder:text-[#F5EDD6]/35"
                                    />
                                </div>
                            </div>

                            {/* Password */}
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <label htmlFor="password" className="text-xs tracking-widest uppercase text-[#F5EDD6]/50">Password</label>
                                    {!registering && <a href="#" className="text-xs hover:underline transition text-[#C9A84C]">Forgot?</a>}
                                </div>
                                <div className="relative">
                                    <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C9A84C]/50" />
                                    <input
                                        id="password" name="password" type="password"
                                        autoComplete={registering ? "new-password" : "current-password"}
                                        minLength={registering ? 8 : undefined}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••••"
                                        required
                                        className="w-full bg-[#0D1B2A]/60 border border-[#C9A84C]/25 text-[#F5EDD6] rounded-lg pl-10 pr-4 py-3 text-sm outline-none focus:border-[#C9A84C] focus:bg-[#0D1B2A]/80 focus:shadow-[0_0_0_3px_rgba(201,168,76,0.12)] transition-all placeholder:text-[#F5EDD6]/35"
                                    />
                                    <Eye size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#C9A84C]/40 hover:text-[#C9A84C] transition" />
                                </div>
                            </div>

                            {registering ? (
                            <div>
                                <label htmlFor="confirmation" className="block text-xs tracking-widest uppercase mb-2 text-[#F5EDD6]/50">Confirm password</label>
                                <div className="relative">
                                    <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C9A84C]/50" />
                                    <input
                                        id="confirmation" name="password_confirmation" autoComplete="new-password" type="password"
                                        value={confirmation}
                                        onChange={(e) => setConfirmation(e.target.value)}
                                        placeholder="Repeat your password"
                                        required
                                        className="w-full bg-[#0D1B2A]/60 border border-[#C9A84C]/25 text-[#F5EDD6] rounded-lg pl-10 pr-4 py-3 text-sm outline-none focus:border-[#C9A84C] focus:bg-[#0D1B2A]/80 focus:shadow-[0_0_0_3px_rgba(201,168,76,0.12)] transition-all placeholder:text-[#F5EDD6]/35"
                                    />
                                </div>
                            </div>
                            ) : (
                            <div className="flex items-center gap-3">
                                <div className="w-4 h-4 rounded border border-[#C9A84C]/40 bg-[#C9A84C]/10 flex items-center justify-center">
                                    <Check size={10} className="text-[#C9A84C]" />
                                </div>
                                <span className="text-xs text-[#F5EDD6]/50">Keep me signed in</span>
                            </div>

                            )}
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full py-3.5 rounded-lg flex items-center justify-center gap-2 bg-gradient-to-br from-[#C9A84C] to-[#E8C97A] text-[#0D1B2A] font-bold text-[0.78rem] tracking-[0.08em] uppercase transition-all hover:shadow-[0_8px_24px_rgba(201,168,76,0.35)] hover:-translate-y-px disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Compass size={14} />}
                                {isSubmitting ? 'Please wait...' : registering ? 'Create account' : 'Begin Exploring'}
                            </button>
                        </div>
                    </form>

                    {/* Divider */}
                    <div className="flex items-center gap-4 mb-6">
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C9A84C] to-transparent opacity-30"></div>
                        <span className="text-xs text-[#F5EDD6]/30">or</span>
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C9A84C] to-transparent opacity-30"></div>
                    </div>

                    {/* Social login */}
                    <div className="grid mb-8">
                        <button
                            onClick={handleGoogleLogin}
                            type="button"
                            className="flex items-center justify-center gap-2 py-3 rounded-lg text-xs font-medium transition hover:bg-white/5 border border-[#C9A84C]/15 text-[#F5EDD6]/70 hover:text-[#F5EDD6]"
                        >
                            {/* Simple Google SVG Icon */}
                            <svg viewBox="0 0 24 24" className="w-4 h-4" xmlns="http://www.w3.org/2000/svg">
                                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                            </svg>
                            Continue with Google
                        </button>
                    </div>

                    <p className="text-center text-sm text-[#F5EDD6]/40">
                        {registering ? 'Already have an account?' : 'New to GeoDiscover?'}
                        <Link to={registering ? '/login' : '/register'} className="font-medium ml-1 underline underline-offset-4 text-[#C9A84C]">
                            {registering ? 'Sign in' : 'Create an account'}
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
