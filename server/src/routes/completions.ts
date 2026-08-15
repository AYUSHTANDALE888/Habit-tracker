import express from 'express';
import { toggleCompletion, getCompletions, getWeeklyCompletions } from '../controllers/completions';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

router.use(authenticateToken);

router.post('/toggle', toggleCompletion);
router.get('/weekly', getWeeklyCompletions);
router.get('/', getCompletions);

export default router;
