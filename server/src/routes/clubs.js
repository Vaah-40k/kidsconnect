import { Router } from "express";
import { Op } from "sequelize";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { Club, Category, Group, Review, User, Child } from "../models/index.js";
import { auth, optionalAuth, adminOnly } from "../middleware/auth.js";
import { clean, validClub } from "../utils/validation.js";

const router = Router();
const normalizeInterest = (value) =>
  String(value ?? "")
    .toLocaleLowerCase("ru")
    .replace(/ё/g, "е")
    .trim();
const parseInterests = (value) => {
  const values = Array.isArray(value)
    ? value
    : String(value ?? "").split(/[,;\n]+/);
  return [
    ...new Set(values.map((x) => clean(String(x))).filter(Boolean)),
  ].slice(0, 15);
};
const parseCoordinate = (value) =>
  value === undefined || value === null || value === ""
    ? null
    : Number(String(value).replace(",", "."));
const ageOnDate = (birthDate) => {
  const [year, month, day] = String(birthDate)
    .slice(0, 10)
    .split("-")
    .map(Number);
  const today = new Date();
  return (
    today.getFullYear() -
    year -
    (today.getMonth() + 1 < month ||
    (today.getMonth() + 1 === month && today.getDate() < day)
      ? 1
      : 0)
  );
};
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(__dirname, "../../uploads");
fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.mimetype))
      return cb(
        new Error("Можно загрузить только изображение JPG, PNG или WEBP"),
      );
    cb(null, true);
  },
});

router.get("/meta/categories", async (req, res, next) => {
  try {
    res.json(await Category.findAll({ order: [["name", "ASC"]] }));
  } catch (e) {
    next(e);
  }
});
router.get("/meta/interests", async (req, res, next) => {
  try {
    const clubs = await Club.findAll({
      where: { isActive: true },
      attributes: ["interests"],
    });
    const values = [
      ...new Set(
        clubs.flatMap((club) =>
          Array.isArray(club.interests) ? club.interests : [],
        ),
      ),
    ].sort((a, b) => a.localeCompare(b, "ru"));
    res.json(values);
  } catch (e) {
    next(e);
  }
});
router.get("/", optionalAuth, async (req, res, next) => {
  try {
    const { q, city, category, age, maxPrice, day } = req.query;
    const requestedInterests = (
      Array.isArray(req.query.interests)
        ? req.query.interests
        : String(req.query.interests ?? req.query.interest ?? "").split(",")
    )
      .map(normalizeInterest)
      .filter(Boolean);
    const paginated =
      req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 9),
    );
    const offset = (page - 1) * limit;

    const includeInactive =
      req.user?.role === "admin" &&
      String(req.query.includeInactive) === "true";

    const where = includeInactive ? {} : { isActive: true };
    if (q) {
      where[Op.or] = [
        { title: { [Op.like]: `%${q}%` } },
        { description: { [Op.like]: `%${q}%` } },
        { address: { [Op.like]: `%${q}%` } },
      ];
    }
    if (city) where.city = { [Op.like]: `%${city}%` };
    if (age)
      where[Op.and] = [
        { ageFrom: { [Op.lte]: Number(age) } },
        { ageTo: { [Op.gte]: Number(age) } },
      ];
    if (maxPrice !== undefined && maxPrice !== "")
      where.price = { [Op.lte]: Number(maxPrice) };

    const include = [{ model: Category }];
    if (category) include[0].where = { slug: category };
    if (day)
      include.push({
        model: Group,
        required: true,
        where: { weekdays: { [Op.like]: `%${day}%` } },
      });

    // Preserve the original array response for AdminView and existing API consumers.
    // Public catalogue requests opt in to pagination with page/limit query parameters.
    if (!paginated) {
      let clubs = await Club.findAll({
        where,
        include,
        order: [["createdAt", "DESC"]],
      });
      if (requestedInterests.length) {
        clubs = clubs.filter((club) => {
          const tags = (
            Array.isArray(club.interests) ? club.interests : []
          ).map(normalizeInterest);
          return requestedInterests.some((selected) =>
            tags.some(
              (tag) =>
                tag === selected ||
                tag.includes(selected) ||
                selected.includes(tag),
            ),
          );
        });
      }
      return res.json(clubs);
    }

    // Interest values are JSON tags and support partial matching in the current product rules.
    // Apply this filter before slicing so pagination never drops valid matches.
    if (requestedInterests.length) {
      let clubs = await Club.findAll({
        where,
        include,
        order: [["createdAt", "DESC"]],
      });
      clubs = clubs.filter((club) => {
        const tags = (Array.isArray(club.interests) ? club.interests : []).map(
          normalizeInterest,
        );
        return requestedInterests.some((selected) =>
          tags.some(
            (tag) =>
              tag === selected ||
              tag.includes(selected) ||
              selected.includes(tag),
          ),
        );
      });
      const total = clubs.length;
      const items = clubs.slice(offset, offset + limit);
      return res.json({
        items,
        total,
        page,
        limit,
        hasMore: offset + items.length < total,
      });
    }

    const result = await Club.findAndCountAll({
      where,
      include,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
      distinct: true,
      col: "id",
    });
    return res.json({
      items: result.rows,
      total: result.count,
      page,
      limit,
      hasMore: offset + result.rows.length < result.count,
    });
  } catch (e) {
    next(e);
  }
});

router.get("/recommendations", auth, async (req, res, next) => {
  try {
    if (req.user.role !== "parent")
      return res
        .status(403)
        .json({ message: "Рекомендации доступны родителям" });
    const children = await Child.findAll({
      where: { userId: req.user.id },
      order: [["createdAt", "ASC"]],
    });
    const eligibleChildren = children
      .map((child) => ({ child, age: ageOnDate(child.birthDate) }))
      .filter(
        ({ child }) =>
          Array.isArray(child.interests) && child.interests.length > 0,
      );
    if (!eligibleChildren.length)
      return res.json({ recommendations: [], childrenCount: children.length });

    const ageConditions = eligibleChildren.map(({ age }) => ({
      ageFrom: { [Op.lte]: age },
      ageTo: { [Op.gte]: age },
    }));
    const clubs = await Club.findAll({
      where: { isActive: true, [Op.or]: ageConditions },
      include: [Category],
      order: [["createdAt", "DESC"]],
    });
    const recommendations = [];

    for (const { child, age } of eligibleChildren) {
      const childInterests = (
        Array.isArray(child.interests) ? child.interests : []
      ).map(normalizeInterest);
      for (const club of clubs) {
        if (age < Number(club.ageFrom) || age > Number(club.ageTo)) continue;
        const clubInterests = (
          Array.isArray(club.interests) ? club.interests : []
        ).map(normalizeInterest);
        const matchedInterests = (
          Array.isArray(child.interests) ? child.interests : []
        ).filter((childInterest) => {
          const normalized = normalizeInterest(childInterest);
          return clubInterests.some(
            (tag) =>
              tag === normalized ||
              tag.includes(normalized) ||
              normalized.includes(tag),
          );
        });
        if (!matchedInterests.length) continue;
        recommendations.push({
          ...club.toJSON(),
          matchedChild: { id: child.id, name: child.name, age },
          matchedInterests,
          recommendationReason: `Подходит по возрасту (${age} лет) и интересам: ${matchedInterests.join(", ")}`,
          matchCount: matchedInterests.length,
        });
      }
    }
    recommendations.sort(
      (a, b) =>
        b.matchCount - a.matchCount || a.title.localeCompare(b.title, "ru"),
    );
    res.json({ recommendations, childrenCount: children.length });
  } catch (e) {
    next(e);
  }
});

router.get("/export/:format", auth, adminOnly, async (req, res, next) => {
  try {
    const {
      name = "",
      direction = "",
      age = "",
      minPrice = "",
      maxPrice = "",
    } = req.query;
    const where = { isActive: true };
    if (name) where.title = { [Op.like]: `%${name}%` };
    if (age !== "")
      where[Op.and] = [
        { ageFrom: { [Op.lte]: Number(age) } },
        { ageTo: { [Op.gte]: Number(age) } },
      ];
    if (minPrice !== "" || maxPrice !== "") {
      where.price = {};
      if (minPrice !== "") where.price[Op.gte] = Number(minPrice);
      if (maxPrice !== "") where.price[Op.lte] = Number(maxPrice);
    }
    const include = [{ model: Category }];
    if (direction)
      include[0].where = Number(direction)
        ? { id: Number(direction) }
        : { name: { [Op.like]: `%${direction}%` } };
    const rows = await Club.findAll({
      where,
      include,
      order: [["title", "ASC"]],
    });
    const data = rows.map((c) => ({
      Название: c.title,
      Направление: c.Category?.name || "",
      "Возраст от": c.ageFrom,
      "Возраст до": c.ageTo,
      "Цена в месяц, ₽": Number(c.price),
      Город: c.city,
      Адрес: c.address,
      Широта: c.latitude ?? "",
      Долгота: c.longitude ?? "",
      Интересы: (c.interests || []).join(", "),
      Преподаватель: c.teacher || "",
      Телефон: c.phone || "",
      Описание: c.description,
    }));
    const format = String(req.params.format).toLowerCase();
    const filename = `kidsconnect-clubs-${new Date().toISOString().slice(0, 10)}`;
    if (format === "xlsx" || format === "excel") {
      const XLSX = await import("xlsx");
      const book = XLSX.utils.book_new();
      const sheet = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(book, sheet, "Кружки");
      const buffer = XLSX.write(book, { type: "buffer", bookType: "xlsx" });
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}.xlsx"`,
      );
      return res.send(buffer);
    }
    if (format === "pdf") {
      const PDFDocument = (await import("pdfkit")).default;
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}.pdf"`,
      );
      const doc = new PDFDocument({
        size: "A4",
        margin: 28,
        layout: "landscape",
      });
      doc.pipe(res);
      const fontPath = [
        path.resolve(__dirname, "../assets/DejaVuSans.ttf"),
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf",
      ].find((f) => fs.existsSync(f));
      if (fontPath) doc.font(fontPath);
      const headers = [
        "Название",
        "Направление",
        "Возраст",
        "Цена / месяц",
        "Описание",
      ];
      const widths = [112, 100, 58, 72, 422];
      const startX = 28;
      const tableWidth = widths.reduce((a, b) => a + b, 0);
      const drawHeader = () => {
        doc
          .fontSize(15)
          .text("KidsConnect — список кружков", { align: "center" });
        doc
          .moveDown(0.5)
          .fontSize(8)
          .text(`Сформировано: ${new Date().toLocaleDateString("ru-RU")}`);
        let x = startX,
          y = doc.y + 8;
        const h = 28;
        headers.forEach((label, i) => {
          doc.rect(x, y, widths[i], h).stroke();
          doc
            .fontSize(7)
            .text(label, x + 4, y + 7, { width: widths[i] - 8, height: h - 8 });
          x += widths[i];
        });
        doc.y = y + h;
        return doc.y;
      };
      let y = drawHeader();
      data.forEach((r, index) => {
        const values = [
          r["Название"],
          r["Направление"],
          `${r["Возраст от"]}–${r["Возраст до"]} лет`,
          `${r["Цена в месяц, ₽"]} ₽`,
          r["Описание"] || "",
        ];
        doc.fontSize(7);
        const heights = values.map((v, i) =>
          doc.heightOfString(String(v), {
            width: widths[i] - 8,
            align: "left",
          }),
        );
        const rowH = Math.max(28, ...heights.map((h) => h + 10));
        if (y + rowH > doc.page.height - 28) {
          doc.addPage();
          y = drawHeader();
        }
        let x = startX;
        values.forEach((value, i) => {
          doc.rect(x, y, widths[i], rowH).stroke();
          doc.text(String(value), x + 4, y + 5, {
            width: widths[i] - 8,
            height: rowH - 8,
            align: "left",
          });
          x += widths[i];
        });
        y += rowH;
      });
      doc.end();
      return;
    }
    if (format === "docx" || format === "word") {
      const {
        Document,
        Paragraph,
        Table,
        TableRow,
        TableCell,
        WidthType,
        Packer,
        HeadingLevel,
      } = await import("docx");
      const headers = [
        "Название",
        "Направление",
        "Возраст",
        "Цена / месяц",
        "Описание",
      ];
      const rowsDoc = [
        new TableRow({
          children: headers.map(
            (x) =>
              new TableCell({
                children: [new Paragraph({ text: x, bold: true })],
              }),
          ),
        }),
        ...data.map(
          (r) =>
            new TableRow({
              children: [
                r["Название"],
                r["Направление"],
                `${r["Возраст от"]}–${r["Возраст до"]} лет`,
                `${r["Цена в месяц, ₽"]} ₽`,
                r["Описание"],
              ].map(
                (x) =>
                  new TableCell({ children: [new Paragraph(String(x ?? ""))] }),
              ),
            }),
        ),
      ];
      const document = new Document({
        sections: [
          {
            properties: { page: { size: { orientation: "landscape" } } },
            children: [
              new Paragraph({
                text: "KidsConnect — список кружков",
                heading: HeadingLevel.HEADING_1,
              }),
              new Paragraph(
                `Сформировано: ${new Date().toLocaleDateString("ru-RU")}`,
              ),
              new Table({
                rows: rowsDoc,
                width: { size: 100, type: WidthType.PERCENTAGE },
                columnWidths: [2600, 1500, 1100, 1300, 6500],
              }),
            ],
          },
        ],
      });
      const buffer = await Packer.toBuffer(document);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}.docx"`,
      );
      return res.send(buffer);
    }
    return res
      .status(400)
      .json({ message: "Формат должен быть xlsx, pdf или docx" });
  } catch (e) {
    next(e);
  }
});

router.get("/import/template", auth, adminOnly, async (_req, res, next) => {
  try {
    const XLSX = await import("xlsx");
    const headers = [
      [
        "Название",
        "Направление",
        "Описание",
        "Город",
        "Адрес",
        "Возраст от",
        "Возраст до",
        "Цена в месяц",
        "Интересы",
        "Широта",
        "Долгота",
        "Преподаватель",
        "Телефон",
        "Уровень",
        "Программа",
      ],
    ];
    const book = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet(headers);
    sheet["!cols"] = [
      28, 20, 45, 20, 35, 12, 12, 16, 32, 14, 14, 24, 20, 20, 45,
    ].map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(book, sheet, "Кружки");
    const guide = XLSX.utils.aoa_to_sheet([
      ["Поле", "Правило"],
      ["Направление", "Точное название существующей категории из KidsConnect"],
      [
        "Возраст от / до",
        "Целые числа от 2 до 18; минимальный возраст не больше максимального",
      ],
      [
        "Интересы",
        "Не более 15 тегов, до 40 символов каждый; разделитель — запятая или точка с запятой",
      ],
      [
        "Широта / Долгота",
        "Необязательные значения, но их нужно указывать парой; широта -90..90, долгота -180..180",
      ],
      [
        "Обязательные поля",
        "Название, направление, описание, город, адрес, возраст от, возраст до, цена в месяц",
      ],
    ]);
    guide["!cols"] = [{ wch: 22 }, { wch: 88 }];
    XLSX.utils.book_append_sheet(book, guide, "Инструкция");
    const buffer = XLSX.write(book, { type: "buffer", bookType: "xlsx" });
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="kidsconnect-import-template.xlsx"',
    );
    res.send(buffer);
  } catch (e) {
    next(e);
  }
});

const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});
router.post(
  "/import",
  auth,
  adminOnly,
  importUpload.single("file"),
  async (req, res, next) => {
    try {
      if (!req.file)
        return res
          .status(400)
          .json({ message: "Выберите файл Excel (.xlsx или .xls)" });
      const extension = path.extname(req.file.originalname).toLowerCase();
      if (![".xlsx", ".xls", ".csv"].includes(extension))
        return res
          .status(400)
          .json({ message: "Поддерживаются файлы XLSX, XLS и CSV" });

      const XLSX = await import("xlsx");
      let workbook;
      try {
        workbook = XLSX.read(req.file.buffer, {
          type: "buffer",
          cellDates: false,
        });
      } catch {
        return res
          .status(400)
          .json({
            message:
              "Не удалось прочитать файл. Проверьте, что это корректный XLSX, XLS или CSV.",
          });
      }
      const sheetName = workbook.SheetNames[0];
      if (!sheetName)
        return res
          .status(400)
          .json({ message: "В файле не найден лист с данными" });
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
        defval: "",
        raw: false,
      });
      if (!rows.length)
        return res
          .status(400)
          .json({ message: "В файле нет строк для импорта" });
      if (rows.length > 1000)
        return res
          .status(400)
          .json({
            message: "За один раз можно импортировать не более 1000 кружков",
          });

      const categories = await Category.findAll();
      const categoryByName = new Map(
        categories.map((item) => [normalizeInterest(item.name), item]),
      );
      const categoryById = new Map(
        categories.map((item) => [String(item.id), item]),
      );
      const getValue = (row, aliases) => {
        const entries = Object.entries(row).map(([key, value]) => [
          String(key)
            .toLocaleLowerCase("ru")
            .replace(/[^\p{L}\p{N}]/gu, ""),
          value,
        ]);
        const aliasSet = new Set(
          aliases.map((value) =>
            value.toLocaleLowerCase("ru").replace(/[^\p{L}\p{N}]/gu, ""),
          ),
        );
        return entries.find(([key]) => aliasSet.has(key))?.[1] ?? "";
      };
      const imported = [];
      const errors = [];
      const existingRows = await Club.findAll({
        attributes: ["title", "city", "address"],
      });
      const seenKeys = new Set(
        existingRows.map((club) =>
          [club.title, club.city, club.address]
            .map(normalizeInterest)
            .join("|"),
        ),
      );

      for (let index = 0; index < rows.length; index++) {
        const row = rows[index];
        const categoryValue = String(
          getValue(row, ["Направление", "Категория", "category", "categoryId"]),
        ).trim();
        const category =
          categoryById.get(categoryValue) ||
          categoryByName.get(normalizeInterest(categoryValue));
        const payload = {
          title: String(
            getValue(row, ["Название", "Название кружка", "title"]),
          ).trim(),
          description: String(
            getValue(row, ["Описание", "description"]),
          ).trim(),
          city: String(getValue(row, ["Город", "city"])).trim(),
          address: String(getValue(row, ["Адрес", "address"])).trim(),
          ageFrom: getValue(row, ["Возраст от", "ageFrom"]),
          ageTo: getValue(row, ["Возраст до", "ageTo"]),
          price: String(
            getValue(row, [
              "Цена в месяц",
              "Цена в месяц, ₽",
              "Цена",
              "Стоимость",
              "price",
            ]),
          )
            .replace(/[^0-9,.-]/g, "")
            .replace(",", "."),
          categoryId: category?.id || "",
          latitude: String(getValue(row, ["Широта", "latitude"])).replace(
            ",",
            ".",
          ),
          longitude: String(getValue(row, ["Долгота", "longitude"])).replace(
            ",",
            ".",
          ),
          teacher: String(getValue(row, ["Преподаватель", "teacher"])).trim(),
          phone: String(
            getValue(row, ["Телефон", "Телефон педагога", "phone"]),
          ).trim(),
          level: String(getValue(row, ["Уровень", "level"])).trim(),
          program: String(getValue(row, ["Программа", "program"])).trim(),
        };
        const interestValues = getValue(row, [
          "Интересы",
          "Теги интересов",
          "interests",
        ]);
        payload.interests = interestValues;
        const error = !category
          ? "Не найдено направление. Укажите точное название из каталога."
          : validClub(payload);
        if (error) {
          errors.push({ row: index + 2, message: error });
          continue;
        }
        const duplicateKey = [payload.title, payload.city, payload.address]
          .map(normalizeInterest)
          .join("|");
        if (seenKeys.has(duplicateKey)) {
          errors.push({
            row: index + 2,
            message:
              "Такой кружок с этим названием и адресом уже существует; строка пропущена.",
          });
          continue;
        }
        seenKeys.add(duplicateKey);
        imported.push({
          ...payload,
          ageFrom: Number(payload.ageFrom),
          ageTo: Number(payload.ageTo),
          price: Number(payload.price),
          latitude: parseCoordinate(payload.latitude),
          longitude: parseCoordinate(payload.longitude),
          interests: parseInterests(interestValues),
          categoryId: category.id,
          isActive: true,
          image: null,
        });
      }

      if (!imported.length)
        return res
          .status(400)
          .json({
            message: "Не удалось импортировать ни одной строки",
            skipped: errors.length,
            errors: errors.slice(0, 50),
          });
      await Club.bulkCreate(imported, { validate: true });
      res
        .status(201)
        .json({
          imported: imported.length,
          skipped: errors.length,
          errors: errors.slice(0, 50),
        });
    } catch (e) {
      next(e);
    }
  },
);

router.get("/:id", optionalAuth, async (req, res, next) => {
  try {
    const club = await Club.findByPk(req.params.id, {
      include: [
        Category,
        Group,
        { model: Review, include: [{ model: User, attributes: ["name"] }] },
      ],
    });
    if (!club || (!club.isActive && req.user?.role !== "admin"))
      return res.status(404).json({ message: "Кружок не найден" });
    res.json(club);
  } catch (e) {
    next(e);
  }
});
router.post(
  "/",
  auth,
  adminOnly,
  upload.single("image"),
  async (req, res, next) => {
    try {
      const error = validClub(req.body);
      if (error) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: error });
      }
      const category = await Category.findByPk(Number(req.body.categoryId));
      if (!category) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res
          .status(400)
          .json({ message: "Выбранное направление не существует" });
      }
      const image = req.file ? `/uploads/${req.file.filename}` : null;
      const payload = {
        title: clean(req.body.title),
        description: clean(req.body.description),
        address: clean(req.body.address),
        city: clean(req.body.city),
        ageFrom: Number(req.body.ageFrom),
        ageTo: Number(req.body.ageTo),
        price: Number(req.body.price),
        categoryId: Number(req.body.categoryId),
        teacher: clean(req.body.teacher),
        phone: clean(req.body.phone),
        level: clean(req.body.level),
        program: clean(req.body.program),
        latitude: parseCoordinate(req.body.latitude),
        longitude: parseCoordinate(req.body.longitude),
        interests: parseInterests(req.body.interests),
        image,
      };
      const club = await Club.create(payload);
      res.status(201).json(club);
    } catch (e) {
      next(e);
    }
  },
);
router.put(
  "/:id",
  auth,
  adminOnly,
  upload.single("image"),
  async (req, res, next) => {
    try {
      const error = validClub(req.body);
      if (error) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: error });
      }
      const club = await Club.findByPk(req.params.id);
      if (!club) return res.status(404).json({ message: "Кружок не найден" });
      const category = await Category.findByPk(Number(req.body.categoryId));
      if (!category) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res
          .status(400)
          .json({ message: "Выбранное направление не существует" });
      }
      const payload = {
        title: clean(req.body.title),
        description: clean(req.body.description),
        address: clean(req.body.address),
        city: clean(req.body.city),
        ageFrom: Number(req.body.ageFrom),
        ageTo: Number(req.body.ageTo),
        price: Number(req.body.price),
        categoryId: Number(req.body.categoryId),
        teacher: clean(req.body.teacher),
        phone: clean(req.body.phone),
        level: clean(req.body.level),
        program: clean(req.body.program),
        latitude: parseCoordinate(req.body.latitude),
        longitude: parseCoordinate(req.body.longitude),
        interests: parseInterests(req.body.interests),
      };
      if (req.file) {
        if (club.image?.startsWith("/uploads/")) {
          const oldPath = path.join(uploadDir, path.basename(club.image));
          if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }
        payload.image = `/uploads/${req.file.filename}`;
      }
      await club.update(payload);
      res.json(club);
    } catch (e) {
      next(e);
    }
  },
);
router.delete("/:id", auth, adminOnly, async (req, res, next) => {
  try {
    const club = await Club.findByPk(req.params.id);
    if (!club) return res.status(404).json({ message: "Кружок не найден" });
    await club.update({ isActive: false });
    res.json({ message: "Кружок скрыт" });
  } catch (e) {
    next(e);
  }
});
export default router;
