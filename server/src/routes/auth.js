import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { Op } from 'sequelize';
import { auth } from '../middleware/auth.js';
import { clean, validEmail, validFullName, validPhone } from '../utils/validation.js';

const router = Router();
const tokenFor = user => jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'dev_secret_change_me', { expiresIn: '7d' });
const publicUser = user => ({
  id: user.id, name: user.name, lastName: user.lastName, firstName: user.firstName,
  middleName: user.middleName, email: user.email, phone: user.phone, role: user.role,
  secondParent: user.secondParentLastName ? {
    lastName: user.secondParentLastName, firstName: user.secondParentFirstName,
    middleName: user.secondParentMiddleName, email: user.secondParentEmail,
    phone: user.secondParentPhone
  } : null
});

router.post('/register', async (req, res, next) => {
  try {
    const lastName = clean(req.body.lastName);
    const firstName = clean(req.body.firstName);
    const middleName = clean(req.body.middleName);
    const name = [lastName, firstName, middleName].join(' ');
    const email = clean(req.body.email).toLowerCase();
    const phone = clean(req.body.phone);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const hasSecondParent = req.body.hasSecondParent === true;
    const secondParentLastName = hasSecondParent ? clean(req.body.secondParentLastName) : '';
    const secondParentFirstName = hasSecondParent ? clean(req.body.secondParentFirstName) : '';
    const secondParentMiddleName = hasSecondParent ? clean(req.body.secondParentMiddleName) : '';
    const secondParentEmail = hasSecondParent ? clean(req.body.secondParentEmail).toLowerCase() : '';
    const secondParentPhone = hasSecondParent ? clean(req.body.secondParentPhone) : '';

    if (!validFullName(name)) return res.status(400).json({ message: 'Заполните фамилию, имя и отчество первого родителя' });
    if (!validEmail(email)) return res.status(400).json({ message: 'Введите корректный email' });
    if (!validPhone(phone)) return res.status(400).json({ message: 'Введите корректный номер телефона первого родителя (от 10 до 15 цифр)' });
    if (hasSecondParent) {
      const secondName = [secondParentLastName, secondParentFirstName, secondParentMiddleName].join(' ');
      if (!validFullName(secondName)) return res.status(400).json({ message: 'Заполните ФИО второго родителя: фамилию, имя и отчество' });
      if (!validEmail(secondParentEmail)) return res.status(400).json({ message: 'Введите корректный email второго родителя' });
      if (!validPhone(secondParentPhone)) return res.status(400).json({ message: 'Введите корректный телефон второго родителя' });
    }
    if (password.length < 8 || password.length > 72 || !/[a-zа-я]/i.test(password) || !/[A-ZА-Я]/.test(password) || !/\d/.test(password)) {
      return res.status(400).json({ message: 'Пароль: минимум 8 символов, заглавная и строчная буквы и цифра' });
    }
    if (await User.findOne({ where: { email } })) return res.status(409).json({ message: 'Пользователь с таким email уже существует' });
    const user = await User.create({
      name, lastName, firstName, middleName, email, phone,
      secondParentLastName: secondParentLastName || null,
      secondParentFirstName: secondParentFirstName || null,
      secondParentMiddleName: secondParentMiddleName || null,
      secondParentEmail: secondParentEmail || null,
      secondParentPhone: secondParentPhone || null,
      password: await bcrypt.hash(password, 12)
    });
    res.status(201).json({ token: tokenFor(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = clean(req.body.email).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!validEmail(email) || !password || password.length > 72) return res.status(400).json({ message: 'Введите корректный email и пароль' });
    const user = await User.findOne({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: 'Неверный email или пароль' });
    res.json({ token: tokenFor(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

router.get('/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

router.put('/me', auth, async (req, res, next) => {
  try {
    const fields = ['lastName','firstName','middleName'];
    const data = Object.fromEntries(fields.map(k => [k, clean(req.body[k])]));
    const email = clean(req.body.email).toLowerCase();
    const phone = clean(req.body.phone);
    if (fields.some(k => !data[k] || data[k].length > 40)) return res.status(400).json({message:'Заполните ФИО первого родителя'});
    if (!validEmail(email)) return res.status(400).json({message:'Введите корректный email'});
    if (!validPhone(phone)) return res.status(400).json({message:'Введите корректный телефон'});
    const duplicate = await User.findOne({where:{email, id:{[Op.ne]: req.user.id}}});
    if (duplicate) return res.status(409).json({message:'Этот email уже используется'});
    const hasSecond = req.body.hasSecondParent === true;
    const second = ['secondParentLastName','secondParentFirstName','secondParentMiddleName','secondParentEmail','secondParentPhone'];
    if (hasSecond) {
      if (second.slice(0,3).some(k => !clean(req.body[k])) || !validEmail(clean(req.body.secondParentEmail)) || !validPhone(clean(req.body.secondParentPhone))) return res.status(400).json({message:'Проверьте данные второго родителя'});
    }
    await req.user.update({...data, name:[data.lastName,data.firstName,data.middleName].join(' '), email, phone,
      secondParentLastName:hasSecond?clean(req.body.secondParentLastName):null,
      secondParentFirstName:hasSecond?clean(req.body.secondParentFirstName):null,
      secondParentMiddleName:hasSecond?clean(req.body.secondParentMiddleName):null,
      secondParentEmail:hasSecond?clean(req.body.secondParentEmail).toLowerCase():null,
      secondParentPhone:hasSecond?clean(req.body.secondParentPhone):null});
    res.json({user:publicUser(req.user)});
  } catch(e){next(e);}
});
export default router;
