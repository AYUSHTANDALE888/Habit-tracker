import express from 'express';
import {
    register,
    login,
    logout,
    me,
    updateProfile,
    exportUserData,
    changePassword,
    resetPassword,
} from '../controllers/auth';
import { createAuthRateLimiter } from '../lib/rateLimit';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

const loginLimiter = createAuthRateLimiter({
    prefix: 'rl:auth:login:',
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: { error: 'Too many sign-in attempts. Please wait 15 minutes and try again.' },
});

const registerLimiter = createAuthRateLimiter({
    prefix: 'rl:auth:register:',
    windowMs: 60 * 60 * 1000,
    max: 10,
    message: { error: 'Too many registration attempts. Please try again later.' },
});

const passwordChangeLimiter = createAuthRateLimiter({
    prefix: 'rl:auth:password:',
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: 'Too many password update attempts. Please wait and try again.' },
});

const resetPasswordLimiter = createAuthRateLimiter({
    prefix: 'rl:auth:reset-password:',
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: 'Too many password reset attempts. Please wait 15 minutes and try again.' },
});

router.post('/register', registerLimiter, register);
router.post('/login', loginLimiter, login);
router.post('/logout', logout);
router.post('/reset-password', resetPasswordLimiter, resetPassword);
router.get('/me', authenticateToken, me);
router.put('/profile', authenticateToken, updateProfile);
router.put('/password', passwordChangeLimiter, authenticateToken, changePassword);
router.get('/export', authenticateToken, exportUserData);

export default router;
