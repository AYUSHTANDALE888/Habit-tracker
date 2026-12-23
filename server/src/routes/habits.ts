import express from 'express';
import { getHabits, getHabitById, createHabit, updateHabit, deleteHabit } from '../controllers/habits';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

router.use(authenticateToken);

router.get('/', getHabits);
router.get('/:id', getHabitById);
router.post('/', createHabit);
router.put('/:id', updateHabit);
router.delete('/:id', deleteHabit);

export default router;
