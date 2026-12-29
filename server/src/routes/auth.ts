import express from 'express';
import { rateLimit } from 'express-rate-limit';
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
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many sign-in attempts. Please wait 15 minutes and try again.' },
});

const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many registration attempts. Please try again later.' },
});

const passwordChangeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many password update attempts. Please wait and try again.' },
});

const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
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
