import express from 'express';
import { toggleCompletion, getCompletions } from '../controllers/completions';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

router.use(authenticateToken);

router.post('/toggle', toggleCompletion);
router.get('/', getCompletions);

export default router;
