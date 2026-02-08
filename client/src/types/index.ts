export interface User {
    id: string;
    email: string;
    fullName: string | null;
    avatarUrl: string | null;
    subscriptionTier: 'free' | 'premium';
}

export interface Habit {
    id: string;
    name: string;
    icon?: string;
    color?: string;
    isActive: boolean;
    createdAt: string;
}
