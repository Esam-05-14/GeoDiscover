import api from './axios';
import type { User } from './contexts/AuthContext';

async function authenticate(path: '/login' | '/register', data: Record<string, string>) {
    await api.get('/sanctum/csrf-cookie');
    await api.post(path, data);
    return (await api.get<User>('/api/user')).data;
}

export function signIn(email: string, password: string) {
    return authenticate('/login', { email: email.trim().toLowerCase(), password });
}

export function signUp(name: string, email: string, password: string, confirmation: string) {
    return authenticate('/register', {
        name: name.trim(), email: email.trim().toLowerCase(),
        password, password_confirmation: confirmation,
    });
}
