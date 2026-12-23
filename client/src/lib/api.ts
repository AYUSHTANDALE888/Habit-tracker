import axios from 'axios';

const API_BASE_URL =
    import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '/api' : 'http://localhost:3000/api');

const api = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
});

export function extractApiError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data as
            | { error?: string | Array<{ message?: string }>; message?: string }
            | undefined;

        if (data) {
            if (typeof data.error === 'string' && data.error.trim()) {
                return data.error;
            }
            if (Array.isArray(data.error) && data.error.length > 0) {
                const firstMsg = data.error[0]?.message;
                if (firstMsg) return firstMsg;
            }
            if (typeof data.message === 'string' && data.message.trim()) {
                return data.message;
            }
        }
        if (error.message === 'Network Error') {
            return 'Cannot reach the HabitFlow server. Check that the API is running.';
        }
    }
    return fallback;
}

export default api;
