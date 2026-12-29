import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { setUnauthorizedHandler } from '../lib/api';
import { clearQueryCache, setCacheUserScope } from '../lib/queryCache';
import type { User } from '../types';

interface LoginCredentials {
    email: string;
    password: string;
}

interface RegisterPayload {
    email: string;
    password: string;
    fullName?: string;
}

interface UpdateProfilePayload {
    fullName?: string;
    avatarUrl?: string;
}

interface ChangePasswordPayload {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
}

interface AuthContextType {
    user: User | null;
    loading: boolean;
    loggingOut: boolean;
    sessionNotice: string | null;
    clearSessionNotice: () => void;
    login: (data: LoginCredentials) => Promise<void>;
    register: (data: RegisterPayload) => Promise<void>;
    logout: () => Promise<void>;
    updateProfile: (data: UpdateProfilePayload) => Promise<void>;
    changePassword: (data: ChangePasswordPayload) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [loggingOut, setLoggingOut] = useState(false);
    const [sessionNotice, setSessionNotice] = useState<string | null>(null);

    const clearSessionNotice = useCallback(() => {
        setSessionNotice(null);
    }, []);

    useEffect(() => {
        setCacheUserScope(user?.id ?? null);
    }, [user?.id]);

    useEffect(() => {
        setUnauthorizedHandler(() => {
            clearQueryCache();
            setUser(null);
            setSessionNotice('Your session expired or was revoked. Please sign in again.');
        });
        return () => setUnauthorizedHandler(null);
    }, []);

    useEffect(() => {
        let active = true;
        const checkAuth = async () => {
            try {
                const res = await api.get<{ user: User }>('/auth/me');
                if (active) {
                    setCacheUserScope(res.data.user.id);
                    setUser(res.data.user);
                }
            } catch {
                if (active) {
                    clearQueryCache();
                    setUser(null);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };
        void checkAuth();
        return () => {
            active = false;
        };
    }, []);

    const login = useCallback(async (data: LoginCredentials) => {
        const res = await api.post<{ user: User }>('/auth/login', data);
        setSessionNotice(null);
        setCacheUserScope(res.data.user.id);
        setUser(res.data.user);
    }, []);

    const register = useCallback(async (data: RegisterPayload) => {
        const res = await api.post<{ user: User }>('/auth/register', data);
        setSessionNotice(null);
        setCacheUserScope(res.data.user.id);
        setUser(res.data.user);
    }, []);

    const updateProfile = useCallback(async (data: UpdateProfilePayload) => {
        const res = await api.put<{ user: User }>('/auth/profile', data);
        setUser(res.data.user);
    }, []);

    const changePassword = useCallback(async (data: ChangePasswordPayload) => {
        await api.put('/auth/password', data);
    }, []);

    const logout = useCallback(async () => {
        if (loggingOut) return;
        setLoggingOut(true);
        try {
            await api.post('/auth/logout');
        } finally {
            clearQueryCache();
            setSessionNotice(null);
            setUser(null);
            setLoggingOut(false);
        }
    }, [loggingOut]);

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                loggingOut,
                sessionNotice,
                clearSessionNotice,
                login,
                register,
                logout,
                updateProfile,
                changePassword,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
