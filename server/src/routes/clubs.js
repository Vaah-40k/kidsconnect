import { Router } from 'express';
import { Op } from 'sequelize';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Club, Category, Group, Review, User } from '../models/index.js';
import { auth, adminOnly } from '../middleware/auth.js';
import { clean, validClub } from '../utils/validation.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.round(Math.random()*1e9)}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg','image/png','image/webp'];
    if (!allowed.includes(file.mimetype)) return cb(new Error('Можно загрузить только изображение JPG, PNG или WEBP'));
    cb(null, true);
  }
});

router.get('/meta/categories', async (req, res, next) => {
  try { res.json(await Category.findAll({ order: [['name','ASC']] })); } catch(e){next(e);}
});
router.get('/', async (req, res, next) => {
  try {
    const { q, city, category, age, maxPrice, day } = req.query;
    const where = req.user?.role === 'admin' ? {} : { isActive: true };
    if (q) where[Op.or] = [{ title: { [Op.like]: `%${q}%` } }, { description: { [Op.like]: `%${q}%` } }, { address: { [Op.like]: `%${q}%` } }];
    if (city) where.city = { [Op.like]: `%${city}%` };
    if (age) where[Op.and] = [{ ageFrom: { [Op.lte]: Number(age) } }, { ageTo: { [Op.gte]: Number(age) } }];
    if (maxPrice) where.price = { [Op.lte]: Number(maxPrice) };
    const include = [{ model: Category }];
    if (category) include[0].where = { slug: category };
    if (day) include.push({ model: Group, required: true, where: { weekdays: { [Op.like]: `%${day}%` } } });
    const clubs = await Club.findAll({ where, include, order: [['createdAt','DESC']] });
    res.json(clubs);
  } catch(e){next(e);}
});
router.get('/export/:format', auth, adminOnly, async (req, res, next) => {
  try {
    const { name = '', direction = '', age = '', minPrice = '', maxPrice = '' } = req.query;
    const where = { isActive: true };
    if (name) where.title = { [Op.like]: `%${name}%` };
    if (age !== '') where[Op.and] = [{ ageFrom: { [Op.lte]: Number(age) } }, { ageTo: { [Op.gte]: Number(age) } }];
    if (minPrice !== '' || maxPrice !== '') {
      where.price = {};
      if (minPrice !== '') where.price[Op.gte] = Number(minPrice);
      if (maxPrice !== '') where.price[Op.lte] = Number(maxPrice);
    }
    const include = [{ model: Category }];
    if (direction) include[0].where = Number(direction) ? { id: Number(direction) } : { name: { [Op.like]: `%${direction}%` } };
    const rows = await Club.findAll({ where, include, order: [['title','ASC']] });
    const data = rows.map(c => ({
      'Название': c.title, 'Направление': c.Category?.name || '',
      'Возраст от': c.ageFrom, 'Возраст до': c.ageTo,
      'Цена в месяц, ₽': Number(c.price), 'Город': c.city, 'Адрес': c.address,
      'Преподаватель': c.teacher || '', 'Телефон': c.phone || '', 'Описание': c.description
    }));
    const format = String(req.params.format).toLowerCase();
    const filename = `kidsconnect-clubs-${new Date().toISOString().slice(0,10)}`;
    if (format === 'xlsx' || format === 'excel') {
      const XLSX = await import('xlsx');
      const book = XLSX.utils.book_new();
      const sheet = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(book, sheet, 'Кружки');
      const buffer = XLSX.write(book, { type: 'buffer', bookType: 'xlsx' });
      res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition',`attachment; filename="${filename}.xlsx"`); return res.send(buffer);
    }
    if (format === 'pdf') {
      const PDFDocument = (await import('pdfkit')).default;
      res.setHeader('Content-Type','application/pdf'); res.setHeader('Content-Disposition',`attachment; filename="${filename}.pdf"`);
      const doc = new PDFDocument({size:'A4',margin:28,layout:'landscape'}); doc.pipe(res);
      const fontPath = [path.resolve(__dirname, '../assets/DejaVuSans.ttf'),'/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf'].find(f => fs.existsSync(f));
      if (fontPath) doc.font(fontPath);
      const headers = ['Название','Направление','Возраст','Цена / месяц','Описание'];
      const widths = [112,100,58,72,422];
      const startX = 28;
      const tableWidth = widths.reduce((a,b)=>a+b,0);
      const drawHeader = () => {
        doc.fontSize(15).text('KidsConnect — список кружков', {align:'center'});
        doc.moveDown(.5).fontSize(8).text(`Сформировано: ${new Date().toLocaleDateString('ru-RU')}`);
        let x=startX, y=doc.y+8; const h=28;
        headers.forEach((label,i)=>{doc.rect(x,y,widths[i],h).stroke();doc.fontSize(7).text(label,x+4,y+7,{width:widths[i]-8,height:h-8});x+=widths[i];});
        doc.y=y+h; return doc.y;
      };
      let y=drawHeader();
      data.forEach((r,index)=>{
        const values=[r['Название'],r['Направление'],`${r['Возраст от']}–${r['Возраст до']} лет`,`${r['Цена в месяц, ₽']} ₽`,r['Описание']||''];
        doc.fontSize(7);
        const heights=values.map((v,i)=>doc.heightOfString(String(v),{width:widths[i]-8,align:'left'}));
        const rowH=Math.max(28,...heights.map(h=>h+10));
        if(y+rowH>doc.page.height-28){doc.addPage();y=drawHeader();}
        let x=startX;
        values.forEach((value,i)=>{doc.rect(x,y,widths[i],rowH).stroke();doc.text(String(value),x+4,y+5,{width:widths[i]-8,height:rowH-8,align:'left'});x+=widths[i];});
        y+=rowH;
      });
      doc.end(); return;
    }
    if (format === 'docx' || format === 'word') {
      const { Document, Paragraph, Table, TableRow, TableCell, WidthType, Packer, HeadingLevel } = await import('docx');
      const headers = ['Название','Направление','Возраст','Цена / месяц','Описание'];
      const rowsDoc = [new TableRow({children:headers.map(x=>new TableCell({children:[new Paragraph({text:x,bold:true})]}))}), ...data.map(r=>new TableRow({children:[r['Название'],r['Направление'],`${r['Возраст от']}–${r['Возраст до']} лет`,`${r['Цена в месяц, ₽']} ₽`,r['Описание']].map(x=>new TableCell({children:[new Paragraph(String(x ?? ''))]}))}))];
      const document = new Document({sections:[{properties:{page:{size:{orientation:'landscape'}}},children:[new Paragraph({text:'KidsConnect — список кружков',heading:HeadingLevel.HEADING_1}),new Paragraph(`Сформировано: ${new Date().toLocaleDateString('ru-RU')}`),new Table({rows:rowsDoc,width:{size:100,type:WidthType.PERCENTAGE},columnWidths:[2600,1500,1100,1300,6500]})]}]});
      const buffer = await Packer.toBuffer(document);
      res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.wordprocessingml.document'); res.setHeader('Content-Disposition',`attachment; filename="${filename}.docx"`); return res.send(buffer);
    }
    return res.status(400).json({message:'Формат должен быть xlsx, pdf или docx'});
  } catch(e){next(e);}
});

router.get('/:id', async (req, res, next) => {
  try {
    const club = await Club.findByPk(req.params.id, {
      include: [Category, Group, { model: Review, include: [{ model: User, attributes: ['name'] }] }]
    });
    if (!club || (!club.isActive && req.user?.role !== 'admin')) return res.status(404).json({ message: 'Кружок не найден' });
    res.json(club);
  } catch(e){next(e);}
});
router.post('/', auth, adminOnly, upload.single('image'), async (req, res, next) => {
  try {
    const error = validClub(req.body);
    if (error) { if (req.file) fs.unlinkSync(req.file.path); return res.status(400).json({ message: error }); }
    const category = await Category.findByPk(Number(req.body.categoryId));
    if (!category) { if (req.file) fs.unlinkSync(req.file.path); return res.status(400).json({ message: 'Выбранное направление не существует' }); }
    const image = req.file ? `/uploads/${req.file.filename}` : null;
    const payload = {
      title: clean(req.body.title), description: clean(req.body.description), address: clean(req.body.address),
      city: clean(req.body.city), ageFrom: Number(req.body.ageFrom), ageTo: Number(req.body.ageTo),
      price: Number(req.body.price), categoryId: Number(req.body.categoryId), teacher: clean(req.body.teacher),
      phone: clean(req.body.phone), level: clean(req.body.level), program: clean(req.body.program), image
    };
    const club = await Club.create(payload);
    res.status(201).json(club);
  } catch(e){next(e);}
});
router.put('/:id', auth, adminOnly, upload.single('image'), async (req, res, next) => {
  try {
    const error = validClub(req.body);
    if (error) { if (req.file) fs.unlinkSync(req.file.path); return res.status(400).json({ message: error }); }
    const club = await Club.findByPk(req.params.id);
    if (!club) return res.status(404).json({ message: 'Кружок не найден' });
    const category = await Category.findByPk(Number(req.body.categoryId));
    if (!category) { if (req.file) fs.unlinkSync(req.file.path); return res.status(400).json({ message: 'Выбранное направление не существует' }); }
    const payload = {
      title: clean(req.body.title), description: clean(req.body.description), address: clean(req.body.address),
      city: clean(req.body.city), ageFrom: Number(req.body.ageFrom), ageTo: Number(req.body.ageTo),
      price: Number(req.body.price), categoryId: Number(req.body.categoryId), teacher: clean(req.body.teacher),
      phone: clean(req.body.phone), level: clean(req.body.level), program: clean(req.body.program)
    };
    if (req.file) {
      if (club.image?.startsWith('/uploads/')) {
        const oldPath = path.join(uploadDir, path.basename(club.image));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      payload.image = `/uploads/${req.file.filename}`;
    }
    await club.update(payload);
    res.json(club);
  } catch(e){next(e);}
});
router.delete('/:id', auth, adminOnly, async (req, res, next) => {
  try {
    const club = await Club.findByPk(req.params.id);
    if (!club) return res.status(404).json({ message: 'Кружок не найден' });
    await club.update({ isActive: false }); res.json({ message: 'Кружок скрыт' });
  } catch(e){next(e);}
});
export default router;
