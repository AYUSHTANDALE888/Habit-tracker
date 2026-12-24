import express from 'express';
import { register, login, logout, me, updateProfile, exportUserData, changePassword } from '../controllers/auth';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', authenticateToken, me);
router.put('/profile', authenticateToken, updateProfile);
router.put('/password', authenticateToken, changePassword);
router.get('/export', authenticateToken, exportUserData);

export default router;
