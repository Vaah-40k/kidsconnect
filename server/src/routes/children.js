import { Router } from 'express';
import { Child } from '../models/index.js';
import { auth } from '../middleware/auth.js';
import { clean, validFullName } from '../utils/validation.js';
const router = Router();
router.use(auth);
router.get('/', async (req, res, next) => {
  try { res.json(await Child.findAll({ where: { userId: req.user.id }, order: [['createdAt','DESC']] })); }
  catch(e){next(e);}
});
router.post('/', async (req, res, next) => {
  try {
    const lastName = clean(req.body.lastName); const firstName = clean(req.body.firstName); const middleName = clean(req.body.middleName); const name = [lastName,firstName,middleName].join(' ');
    const birthDate = req.body.birthDate;
    const interests = Array.isArray(req.body.interests) ? req.body.interests.map(clean).filter(Boolean).slice(0, 10) : [];
    if (!validFullName(name)) return res.status(400).json({ message: 'Введите полное ФИО ребёнка: фамилия, имя и отчество' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate || '') || Number.isNaN(Date.parse(`${birthDate}T00:00:00`))) return res.status(400).json({ message: 'Укажите корректную дату рождения' });
    const [year, month, day] = birthDate.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return res.status(400).json({ message: 'Такой даты не существует' });
    const now = new Date(); now.setHours(23,59,59,999);
    const age = now.getFullYear() - year - ((now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) ? 1 : 0);
    if (date > now || age < 2 || age > 18) return res.status(400).json({ message: 'Ребёнку должно быть от 2 до 18 лет' });
    if (interests.some(x => x.length > 40)) return res.status(400).json({ message: 'Каждый интерес должен быть не длиннее 40 символов' });
    res.status(201).json(await Child.create({ name, lastName, firstName, middleName, birthDate, interests, userId: req.user.id }));
  } catch(e){next(e);}
});
router.put('/:id', async (req, res, next) => {
  try {
    const child = await Child.findOne({where:{id:req.params.id,userId:req.user.id}});
    if (!child) return res.status(404).json({message:'Ребёнок не найден'});
    const lastName=clean(req.body.lastName), firstName=clean(req.body.firstName), middleName=clean(req.body.middleName);
    const name=[lastName,firstName,middleName].join(' ');
    const birthDate=req.body.birthDate;
    const interests=Array.isArray(req.body.interests)?req.body.interests.map(clean).filter(Boolean).slice(0,10):[];
    if (!validFullName(name)) return res.status(400).json({message:'Заполните фамилию, имя и отчество ребёнка'});
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate||'') || Number.isNaN(Date.parse(`${birthDate}T00:00:00`))) return res.status(400).json({message:'Укажите корректную дату рождения'});
    const date=new Date(`${birthDate}T00:00:00`); const now=new Date(); now.setHours(23,59,59,999);
    const [year,month,day]=birthDate.split('-').map(Number);
    const age=now.getFullYear()-year-((now.getMonth()+1<month||(now.getMonth()+1===month&&now.getDate()<day))?1:0);
    if(date>now||age<2||age>18) return res.status(400).json({message:'Ребёнку должно быть от 2 до 18 лет'});
    await child.update({name,lastName,firstName,middleName,birthDate,interests}); res.json(child);
  } catch(e){next(e);}
});
router.delete('/:id', async (req, res, next) => {
  try {
    const child = await Child.findOne({ where: { id: req.params.id, userId: req.user.id } });
    if (!child) return res.status(404).json({ message: 'Ребёнок не найден' });
    await child.destroy(); res.json({ message: 'Ребёнок удалён' });
  } catch(e){next(e);}
});
export default router;
