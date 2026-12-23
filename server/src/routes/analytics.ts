import express from 'express';
import {
    getHabitStats,
    getHeatmap,
    getOverview,
    getLedgerSummary,
    getCohortRetention,
} from '../controllers/analytics';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

router.use(authenticateToken);

router.get('/overview', getOverview);
router.get('/ledger', getLedgerSummary);
router.get('/cohort-retention', getCohortRetention);
router.get('/:id/stats', getHabitStats);
router.get('/:id/heatmap', getHeatmap);

export default router;
