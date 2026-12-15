import { Router } from 'express';
import { Enrollment, Child, Club, Group, User, Notification } from '../models/index.js';
import { adminOnly } from '../middleware/auth.js';
import { auth } from '../middleware/auth.js';
import { clean } from '../utils/validation.js';
const router = Router();
router.use(auth);
router.get('/admin/all', adminOnly, async (req, res, next) => {
  try {
    const rows = await Enrollment.findAll({
      include: [
        { model: User, attributes: ['id','name','lastName','firstName','middleName','email','phone','secondParentLastName','secondParentFirstName','secondParentMiddleName','secondParentEmail','secondParentPhone'] },
        { model: Child }, { model: Club }, { model: Group }
      ], order: [['createdAt','DESC']]
    });
    res.json(rows);
  } catch (e) { next(e); }
});
router.patch('/admin/:id/status', adminOnly, async (req, res, next) => {
  try {
    const allowed = ['pending','confirmed','rejected'];
    if (!allowed.includes(req.body.status)) return res.status(400).json({message:'Выберите один из доступных статусов'});
    const row = await Enrollment.findByPk(req.params.id);
    if (!row) return res.status(404).json({message:'Заявка не найдена'});
    const previousStatus = row.status;
    await row.update({status:req.body.status});
    if (previousStatus !== row.status) {
      const club = await Club.findByPk(row.clubId);
      const statusText = row.status === 'confirmed' ? 'принята' : row.status === 'rejected' ? 'отклонена' : 'возвращена в обработку';
      await Notification.create({
        userId: row.userId, type: 'enrollment_status',
        title: `Изменён статус заявки №${row.id}`,
        message: `Заявка на кружок «${club?.title || 'Кружок'}» ${statusText}.`,
        link: '/account'
      });
    }
    res.json({id:row.id,status:row.status});
  } catch (e) { next(e); }
});

router.get('/', async (req, res, next) => {
  try {
    const rows = await Enrollment.findAll({ where: { userId: req.user.id }, include: [Child, { model: Club, include: [Group] }], order: [['createdAt','DESC']] });
    res.json(rows);
  } catch(e){next(e);}
});
router.post('/', async (req, res, next) => {
  try {
    const childId = Number(req.body.childId), clubId = Number(req.body.clubId);
    const groupId = req.body.groupId ? Number(req.body.groupId) : null;
    const note = clean(req.body.note);
    if (!Number.isInteger(childId) || childId < 1 || !Number.isInteger(clubId) || clubId < 1) return res.status(400).json({ message: 'Выберите ребёнка и кружок' });
    if (note.length > 500) return res.status(400).json({ message: 'Комментарий не должен превышать 500 символов' });
    const child = await Child.findOne({ where: { id: childId, userId: req.user.id } });
    const club = await Club.findByPk(clubId);
    if (!child || !club || !club.isActive) return res.status(400).json({ message: 'Проверьте выбранного ребёнка и кружок' });
    const [birthYear,birthMonth,birthDay] = String(child.birthDate).slice(0,10).split('-').map(Number);
    const today = new Date();
    const childAge = today.getFullYear() - birthYear - ((today.getMonth()+1 < birthMonth || (today.getMonth()+1 === birthMonth && today.getDate() < birthDay)) ? 1 : 0);
    if (childAge < 2) return res.status(400).json({ message: 'Записать в кружок можно ребёнка не младше 2 лет' });
    if (childAge < club.ageFrom || childAge > club.ageTo) return res.status(400).json({ message: `Возраст ребёнка не подходит: кружок принимает детей от ${club.ageFrom} до ${club.ageTo} лет` });
    if (groupId) {
      if (!Number.isInteger(groupId)) return res.status(400).json({ message: 'Некорректная группа' });
      const group = await Group.findOne({ where: { id: groupId, clubId } });
      if (!group) return res.status(400).json({ message: 'Выбранная группа не относится к кружку' });
    }
    const exists = await Enrollment.findOne({ where: { userId: req.user.id, childId, clubId, status: ['pending','confirmed'] } });
    if (exists) return res.status(409).json({ message: 'Ребёнок уже записан в этот кружок' });
    const enrollment = await Enrollment.create({ userId: req.user.id, childId, clubId, groupId, note });
    await Notification.create({
      userId: req.user.id, type: 'enrollment_created',
      title: 'Заявка отправлена',
      message: `Заявка на кружок «${club.title}» создана и ожидает рассмотрения.`,
      link: '/account'
    });
    const admins = await User.findAll({ where: { role: 'admin' }, attributes: ['id'] });
    if (admins.length) {
      await Notification.bulkCreate(admins.map(admin => ({
        userId: admin.id, type: 'new_enrollment',
        title: 'Новая заявка на запись',
        message: `${child.name} отправил(а) заявку на кружок «${club.title}».`,
        link: '/admin'
      })));
    }
    res.status(201).json(enrollment);
  } catch(e){next(e);}
});
router.patch('/:id/cancel', async (req, res, next) => {
  try {
    const row = await Enrollment.findOne({ where: { id: req.params.id, userId: req.user.id } });
    if (!row) return res.status(404).json({ message: 'Запись не найдена' });
    await row.update({ status: 'rejected' }); res.json(row);
  } catch(e){next(e);}
});
export default router;
