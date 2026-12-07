import { Router } from 'express';
import { Review, Club } from '../models/index.js';
import { auth } from '../middleware/auth.js';
import { clean } from '../utils/validation.js';
const router = Router();
router.post('/:clubId', auth, async (req, res, next) => {
  try {
    const rating = Number(req.body.rating);
    const text = clean(req.body.text);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: 'Оценка должна быть целым числом от 1 до 5' });
    if (text.length > 2000) return res.status(400).json({ message: 'Отзыв не должен превышать 2000 символов' });
    if (!(await Club.findByPk(req.params.clubId))) return res.status(404).json({ message: 'Кружок не найден' });
    const [review] = await Review.findOrCreate({ where: { userId: req.user.id, clubId: req.params.clubId }, defaults: { rating, text } });
    if (review.rating !== rating || review.text !== text) await review.update({ rating, text });
    res.status(201).json(review);
  } catch(e){next(e);}
});
export default router;
