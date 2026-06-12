'use strict';

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'adminsp246810';

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'data.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');

for (const dir of [DATA_DIR, UPLOAD_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// --- Начальные данные ---
const SEED = {
  site: {
    title: 'SPACEXTEN',
    accent: '#3b82f6',
    theme: 'dark',          // 'dark' | 'light'
    orderUrl: ''            // ссылка «Заказать товар» (мессенджер) по умолчанию
  },
  header: {
    image: '',
    badge: 'Профессиональное оборудование',
    title: 'SPACEXTEN',
    subtitle: 'Техника, запчасти и сервис для тех, кто ценит надёжность.'
  },
  banners: {
    desktop: [],
    mobile: []
  },
  about: {
    title: 'О компании',
    text: 'SPACEXTEN — поставщик профессионального оборудования и комплектующих. Мы подбираем технику под задачу, обеспечиваем оригинальными запчастями и сопровождаем подробными инструкциями по эксплуатации. Работаем с частными клиентами и бизнесом.',
    features: [
      { title: 'Оригинальные запчасти', text: 'Полная совместимость с вашей техникой.' },
      { title: 'Гарантия и сервис', text: 'Поддержка на всём сроке эксплуатации.' },
      { title: 'Видео и PDF инструкции', text: 'Понятные материалы к каждому товару.' }
    ]
  },
  productCategories: [],
  products: [],
  instructionCategories: [],
  leads: [],
  contacts: {
    address: 'г. Москва, ул. Примерная, д. 1',
    phone: '+7 (900) 000-00-00',
    email: 'info@spacexten.ru',
    telegram: '',
    whatsapp: '',
    hours: 'Пн–Пт: 9:00–19:00',
    note: 'Свяжитесь с нами любым удобным способом — поможем подобрать оборудование.'
  }
};

// --- Приведение данных к актуальной схеме (миграция старого data.json) ---
function normalize(d) {
  d = d && typeof d === 'object' ? d : {};
  d.site = Object.assign({ title: 'SPACEXTEN', accent: '#3b82f6', theme: 'dark', orderUrl: '' }, d.site || {});
  if (d.site.theme !== 'light') d.site.theme = d.site.theme === 'dark' ? 'dark' : (d.site.theme || 'dark');
  d.header = Object.assign({ image: '', badge: '', title: 'SPACEXTEN', subtitle: '' }, d.header || {});
  d.banners = Object.assign({ desktop: [], mobile: [] }, d.banners || {});
  if (!Array.isArray(d.banners.desktop)) d.banners.desktop = [];
  if (!Array.isArray(d.banners.mobile)) d.banners.mobile = [];
  d.about = Object.assign({ title: 'О компании', text: '', features: [] }, d.about || {});
  if (!Array.isArray(d.about.features)) d.about.features = [];
  d.productCategories = Array.isArray(d.productCategories) ? d.productCategories : [];
  d.products = Array.isArray(d.products) ? d.products : [];
  d.products.forEach((p) => {
    p.id = p.id || crypto.randomUUID();
    p.name = p.name || 'Без названия';
    p.description = p.description || '';
    p.price = p.price == null ? '' : p.price;
    p.currency = p.currency || '₽';
    p.categoryId = p.categoryId || '';
    p.badge = ['best', 'sale'].includes(p.badge) ? p.badge : '';
    p.images = Array.isArray(p.images) ? p.images : [];
    p.relatedIds = Array.isArray(p.relatedIds) ? p.relatedIds : [];
    p.orderUrl = p.orderUrl || '';
    p.instruction = p.instruction || {};
    p.instruction.videoUrl = p.instruction.videoUrl || '';
    p.instruction.text = p.instruction.text || '';
    p.instruction.pdf = p.instruction.pdf || '';
    p.createdAt = p.createdAt || Date.now();
  });
  d.instructionCategories = Array.isArray(d.instructionCategories) ? d.instructionCategories : [];
  d.instructionCategories.forEach((c) => {
    c.id = c.id || crypto.randomUUID();
    c.name = c.name || 'Категория';
    c.items = Array.isArray(c.items) ? c.items : [];
    c.items.forEach((it) => {
      it.id = it.id || crypto.randomUUID();
      it.title = it.title || 'Без названия';
      it.videoUrl = it.videoUrl || '';
      it.text = it.text || '';
      it.pdf = it.pdf || '';
    });
  });
  d.leads = Array.isArray(d.leads) ? d.leads : [];
  d.contacts = Object.assign(
    { address: '', phone: '', email: '', telegram: '', whatsapp: '', hours: '', note: '' },
    d.contacts || {}
  );
  return d;
}

function readData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return normalize(JSON.parse(raw));
  } catch (e) {
    const seeded = JSON.parse(JSON.stringify(SEED));
    fs.writeFileSync(DATA_FILE, JSON.stringify(seeded, null, 2));
    return seeded;
  }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

if (!fs.existsSync(DATA_FILE)) writeData(JSON.parse(JSON.stringify(SEED)));

function deleteUploaded(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('/uploads/')) return;
  const filePath = path.join(UPLOAD_DIR, path.basename(url));
  fs.unlink(filePath, () => {});
}

// --- Загрузка файлов ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safe = crypto.randomBytes(10).toString('hex');
    cb(null, `${Date.now()}-${safe}${ext}`);
  }
});

const IMAGE_TYPES = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'];
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'pdf') {
      if (ext === '.pdf') return cb(null, true);
      return cb(new Error('Допускается только PDF-файл'));
    }
    if (IMAGE_TYPES.includes(ext)) return cb(null, true);
    return cb(new Error('Недопустимый тип изображения'));
  }
});

// --- Авторизация ---
const sessions = new Set();
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (token && sessions.has(token)) return next();
  return res.status(401).json({ error: 'Требуется авторизация' });
}

app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(path.join(__dirname, 'public')));

// ====================== ПУБЛИЧНОЕ API ======================
app.get('/api/data', (req, res) => {
  const data = readData();
  const { leads, ...pub } = data; // заявки не отдаём публично
  res.json(pub);
});

// Оставить заявку на оптовый прайс (публично)
app.post('/api/leads', (req, res) => {
  const { phone, city, comment } = req.body || {};
  const cleanPhone = String(phone || '').trim();
  if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 5) {
    return res.status(400).json({ error: 'Укажите корректный номер телефона' });
  }
  const data = readData();
  const lead = {
    id: crypto.randomUUID(),
    phone: cleanPhone.slice(0, 40),
    city: String(city || '').trim().slice(0, 120),
    comment: String(comment || '').trim().slice(0, 1000),
    createdAt: Date.now()
  };
  data.leads.unshift(lead);
  writeData(data);
  res.json({ ok: true });
});

// ====================== АВТОРИЗАЦИЯ ======================
app.post('/api/login', (req, res) => {
  const { password } = req.body || {};
  if (password === ADMIN_PASSWORD) {
    const token = crypto.randomBytes(24).toString('hex');
    sessions.add(token);
    return res.json({ token });
  }
  return res.status(401).json({ error: 'Неверный пароль' });
});

app.post('/api/logout', requireAuth, (req, res) => {
  const token = (req.headers.authorization || '').slice(7);
  sessions.delete(token);
  res.json({ ok: true });
});

app.get('/api/me', requireAuth, (req, res) => res.json({ ok: true }));

// ====================== НАСТРОЙКИ САЙТА ======================
app.put('/api/site', requireAuth, (req, res) => {
  const data = readData();
  const { theme, accent, orderUrl, title } = req.body || {};
  if (theme === 'dark' || theme === 'light') data.site.theme = theme;
  if (typeof accent === 'string' && accent) data.site.accent = accent;
  if (typeof orderUrl === 'string') data.site.orderUrl = orderUrl.trim();
  if (typeof title === 'string' && title.trim()) data.site.title = title.trim();
  writeData(data);
  res.json(data.site);
});

// ====================== ЗАЯВКИ (админ) ======================
app.get('/api/leads', requireAuth, (req, res) => {
  res.json(readData().leads);
});

app.delete('/api/leads/:id', requireAuth, (req, res) => {
  const data = readData();
  const before = data.leads.length;
  data.leads = data.leads.filter((l) => l.id !== req.params.id);
  if (data.leads.length === before) return res.status(404).json({ error: 'Заявка не найдена' });
  writeData(data);
  res.json({ ok: true });
});

// ====================== ШАПКА ======================
app.put('/api/header', requireAuth, (req, res) => {
  const data = readData();
  const { badge, title, subtitle } = req.body || {};
  data.header.badge = badge ?? data.header.badge;
  data.header.title = title ?? data.header.title;
  data.header.subtitle = subtitle ?? data.header.subtitle;
  writeData(data);
  res.json(data.header);
});

app.post('/api/header/image', requireAuth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не получен' });
  const data = readData();
  deleteUploaded(data.header.image);
  data.header.image = '/uploads/' + req.file.filename;
  writeData(data);
  res.json(data.header);
});

// ====================== БАННЕРЫ ======================
app.post('/api/banners/:variant', requireAuth, upload.single('image'), (req, res) => {
  const variant = req.params.variant;
  if (!['desktop', 'mobile'].includes(variant)) return res.status(400).json({ error: 'Неверный тип баннера' });
  if (!req.file) return res.status(400).json({ error: 'Файл не получен' });
  const data = readData();
  if (data.banners[variant].length >= 8) {
    deleteUploaded('/uploads/' + req.file.filename);
    return res.status(400).json({ error: 'Максимум 8 баннеров' });
  }
  data.banners[variant].push('/uploads/' + req.file.filename);
  writeData(data);
  res.json(data.banners);
});

app.delete('/api/banners/:variant', requireAuth, (req, res) => {
  const variant = req.params.variant;
  if (!['desktop', 'mobile'].includes(variant)) return res.status(400).json({ error: 'Неверный тип баннера' });
  const { url } = req.body || {};
  const data = readData();
  data.banners[variant] = data.banners[variant].filter((u) => u !== url);
  deleteUploaded(url);
  writeData(data);
  res.json(data.banners);
});

// ====================== О КОМПАНИИ ======================
app.put('/api/about', requireAuth, (req, res) => {
  const data = readData();
  const { title, text, features } = req.body || {};
  data.about.title = title ?? data.about.title;
  data.about.text = text ?? data.about.text;
  if (Array.isArray(features)) data.about.features = features;
  writeData(data);
  res.json(data.about);
});

// ====================== КОНТАКТЫ ======================
app.put('/api/contacts', requireAuth, (req, res) => {
  const data = readData();
  data.contacts = { ...data.contacts, ...(req.body || {}) };
  writeData(data);
  res.json(data.contacts);
});

// ====================== КАТЕГОРИИ ТОВАРОВ ======================
app.post('/api/product-categories', requireAuth, (req, res) => {
  const data = readData();
  const category = { id: crypto.randomUUID(), name: (req.body.name || 'Новая категория').trim() };
  data.productCategories.push(category);
  writeData(data);
  res.json(category);
});

app.put('/api/product-categories/:id', requireAuth, (req, res) => {
  const data = readData();
  const cat = data.productCategories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Категория не найдена' });
  cat.name = (req.body.name ?? cat.name).trim();
  writeData(data);
  res.json(cat);
});

app.delete('/api/product-categories/:id', requireAuth, (req, res) => {
  const data = readData();
  const idx = data.productCategories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Категория не найдена' });
  data.productCategories.splice(idx, 1);
  // Товары из удалённой категории становятся «без категории»
  data.products.forEach((p) => { if (p.categoryId === req.params.id) p.categoryId = ''; });
  writeData(data);
  res.json({ ok: true });
});

// ====================== ТОВАРЫ ======================
const productUpload = upload.fields([
  { name: 'images', maxCount: 5 },
  { name: 'pdf', maxCount: 1 }
]);

function parseRelated(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
  } catch (e) {
    return [];
  }
}

function cleanBadge(v) {
  return ['best', 'sale'].includes(v) ? v : '';
}

app.post('/api/products', requireAuth, productUpload, (req, res) => {
  const data = readData();
  const files = req.files || {};
  const images = (files.images || []).map((f) => '/uploads/' + f.filename);
  const pdf = files.pdf && files.pdf[0] ? '/uploads/' + files.pdf[0].filename : '';

  const product = {
    id: crypto.randomUUID(),
    name: (req.body.name || 'Без названия').trim(),
    description: req.body.description || '',
    price: req.body.price || '',
    currency: req.body.currency || '₽',
    categoryId: req.body.categoryId || '',
    badge: cleanBadge(req.body.badge),
    images: images.slice(0, 5),
    relatedIds: parseRelated(req.body.relatedIds),
    orderUrl: (req.body.orderUrl || '').trim(),
    instruction: {
      videoUrl: req.body.videoUrl || '',
      text: req.body.instructionText || '',
      pdf: pdf
    },
    createdAt: Date.now()
  };
  data.products.unshift(product);
  writeData(data);
  res.json(product);
});

app.put('/api/products/:id', requireAuth, productUpload, (req, res) => {
  const data = readData();
  const product = data.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Товар не найден' });

  const files = req.files || {};

  let keepImages = product.images;
  if (typeof req.body.existingImages === 'string') {
    try {
      const parsed = JSON.parse(req.body.existingImages);
      if (Array.isArray(parsed)) keepImages = parsed;
    } catch (e) {}
  }
  for (const img of product.images) {
    if (!keepImages.includes(img)) deleteUploaded(img);
  }
  const newImages = (files.images || []).map((f) => '/uploads/' + f.filename);
  product.images = [...keepImages, ...newImages].slice(0, 5);

  if (files.pdf && files.pdf[0]) {
    deleteUploaded(product.instruction.pdf);
    product.instruction.pdf = '/uploads/' + files.pdf[0].filename;
  } else if (req.body.removePdf === 'true') {
    deleteUploaded(product.instruction.pdf);
    product.instruction.pdf = '';
  }

  product.name = (req.body.name ?? product.name).trim();
  product.description = req.body.description ?? product.description;
  product.price = req.body.price ?? product.price;
  product.currency = req.body.currency ?? product.currency;
  if (req.body.categoryId !== undefined) product.categoryId = req.body.categoryId || '';
  if (req.body.badge !== undefined) product.badge = cleanBadge(req.body.badge);
  if (req.body.orderUrl !== undefined) product.orderUrl = (req.body.orderUrl || '').trim();
  product.instruction.videoUrl = req.body.videoUrl ?? product.instruction.videoUrl;
  if (req.body.instructionText !== undefined) product.instruction.text = req.body.instructionText;
  if (typeof req.body.relatedIds === 'string') {
    product.relatedIds = parseRelated(req.body.relatedIds);
  }

  writeData(data);
  res.json(product);
});

app.delete('/api/products/:id', requireAuth, (req, res) => {
  const data = readData();
  const idx = data.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Товар не найден' });
  const [removed] = data.products.splice(idx, 1);
  (removed.images || []).forEach(deleteUploaded);
  if (removed.instruction) deleteUploaded(removed.instruction.pdf);
  data.products.forEach((p) => {
    p.relatedIds = (p.relatedIds || []).filter((id) => id !== removed.id);
  });
  writeData(data);
  res.json({ ok: true });
});

// ====================== ИНСТРУКЦИИ (категории) ======================
app.post('/api/instruction-categories', requireAuth, (req, res) => {
  const data = readData();
  const category = { id: crypto.randomUUID(), name: (req.body.name || 'Новая категория').trim(), items: [] };
  data.instructionCategories.push(category);
  writeData(data);
  res.json(category);
});

app.put('/api/instruction-categories/:id', requireAuth, (req, res) => {
  const data = readData();
  const cat = data.instructionCategories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Категория не найдена' });
  cat.name = (req.body.name ?? cat.name).trim();
  writeData(data);
  res.json(cat);
});

app.delete('/api/instruction-categories/:id', requireAuth, (req, res) => {
  const data = readData();
  const idx = data.instructionCategories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Категория не найдена' });
  const [removed] = data.instructionCategories.splice(idx, 1);
  (removed.items || []).forEach((it) => deleteUploaded(it.pdf));
  writeData(data);
  res.json({ ok: true });
});

app.post('/api/instruction-categories/:id/items', requireAuth, upload.single('pdf'), (req, res) => {
  const data = readData();
  const cat = data.instructionCategories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Категория не найдена' });
  const item = {
    id: crypto.randomUUID(),
    title: (req.body.title || 'Без названия').trim(),
    videoUrl: req.body.videoUrl || '',
    text: req.body.text || '',
    pdf: req.file ? '/uploads/' + req.file.filename : ''
  };
  cat.items.push(item);
  writeData(data);
  res.json(item);
});

app.delete('/api/instruction-categories/:id/items/:itemId', requireAuth, (req, res) => {
  const data = readData();
  const cat = data.instructionCategories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Категория не найдена' });
  const idx = cat.items.findIndex((i) => i.id === req.params.itemId);
  if (idx === -1) return res.status(404).json({ error: 'Инструкция не найдена' });
  const [removed] = cat.items.splice(idx, 1);
  deleteUploaded(removed.pdf);
  writeData(data);
  res.json({ ok: true });
});

// ====================== СТРАНИЦЫ ======================
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.use((err, req, res, next) => {
  if (err) {
    const msg = err.message || 'Ошибка загрузки';
    return res.status(400).json({ error: msg });
  }
  next();
});

app.listen(PORT, () => {
  console.log(`SPACEXTEN запущен на порту ${PORT}`);
});
