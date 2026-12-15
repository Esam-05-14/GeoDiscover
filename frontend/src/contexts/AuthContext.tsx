import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import axios from '../axios';

// 1. Define the shape of your Laravel User
export interface User {
    id: number;
    name: string;
    email: string;
    role: string;
    avatar: string
}

// 2. Define what the Context makes available to your app
interface AuthContextType {
    user: User | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (name: string, email: string, password: string, confirmation: string) => Promise<void>;
    logout: () => Promise<void>;
}

// 3. Create the context with an undefined default state
const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        const checkUser = async () => {
            try {
                const response = await axios.get<User>('/api/user');
                setUser(response.data);
            } catch (error) {
                setUser(null);
            } finally {
                setLoading(false);
            }
        };
        checkUser();
    }, []);

    const authenticate = async (path: '/login' | '/register', data: Record<string, string>) => {
        await axios.get('/sanctum/csrf-cookie');
        await axios.post(path, data);
        const response = await axios.get<User>('/api/user');
        setUser(response.data);
    };

    const login = (email: string, password: string) => authenticate('/login', { email, password });

    const register = (name: string, email: string, password: string, confirmation: string) =>
        authenticate('/register', { name, email, password, password_confirmation: confirmation });

    const logout = async (): Promise<void> => {
        await axios.post('/logout');
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, register, logout, loading }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

// Custom hook with a safety check
export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};