(function () {
  'use strict';

  const TOKEN_KEY = 'spx_token';
  let token = localStorage.getItem(TOKEN_KEY) || '';
  let DATA = null;
  let LEADS = [];
  let currentTab = 'header';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function toast(msg, type = 'success') {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show ' + type;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.className = 'toast ' + type; }, 2800);
  }

  // Админ-панель всегда в тёмном оформлении; смена темы влияет только на сайт.

  // ---------- API ----------
  async function api(method, url, body, isForm) {
    const opts = { method, headers: { Authorization: 'Bearer ' + token } };
    if (body) {
      if (isForm) opts.body = body;
      else { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    }
    const res = await fetch(url, opts);
    if (res.status === 401) { logout(); throw new Error('Сессия истекла, войдите снова'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Ошибка запроса');
    return data;
  }

  async function loadData() {
    DATA = await (await fetch('/api/data')).json();
  }

  async function loadLeads() {
    try { LEADS = await api('GET', '/api/leads'); }
    catch (e) { LEADS = []; }
    updateLeadsBadge();
  }

  function updateLeadsBadge() {
    const badge = $('#leads-badge');
    if (!badge) return;
    badge.textContent = LEADS.length;
    badge.hidden = LEADS.length === 0;
  }

  // ---------- Авторизация ----------
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = $('#password').value;
    $('#login-error').textContent = '';
    try {
      const res = await fetch('/api/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка входа');
      token = data.token;
      localStorage.setItem(TOKEN_KEY, token);
      enterApp();
    } catch (err) {
      $('#login-error').textContent = err.message;
    }
  });

  function logout() {
    if (token) {
      fetch('/api/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + token } }).catch(() => {});
    }
    token = '';
    localStorage.removeItem(TOKEN_KEY);
    $('#admin-app').hidden = true;
    $('#login-screen').style.display = 'grid';
  }
  $('#logout-btn').addEventListener('click', logout);

  async function enterApp() {
    $('#login-screen').style.display = 'none';
    $('#admin-app').hidden = false;
    await loadData();
    await loadLeads();
    renderTab(currentTab);
  }

  // ---------- Вкладки ----------
  $$('.admin__tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      $$('.admin__tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      currentTab = tab.dataset.tab;
      renderTab(currentTab);
    });
  });

  function renderTab(tab) {
    if (tab === 'header') renderHeaderTab();
    else if (tab === 'about') renderAboutTab();
    else if (tab === 'catalog') renderCatalogTab();
    else if (tab === 'instructions') renderInstructionsTab();
    else if (tab === 'leads') renderLeadsTab();
    else if (tab === 'contacts') renderContactsTab();
    else if (tab === 'settings') renderSettingsTab();
  }

  async function reloadAndRender() {
    await loadData();
    renderTab(currentTab);
  }

  // ========================================================
  // ШАПКА И БАННЕРЫ
  // ========================================================
  function renderHeaderTab() {
    const h = DATA.header || {};
    const b = DATA.banners || { desktop: [], mobile: [] };
    $('#panel').innerHTML = `
      <div class="panel-head"><div><h2>Шапка и баннеры</h2><p>Название, подзаголовок и слайдер баннеров на первом экране.</p></div></div>

      <div class="card-block">
        <h3>Тексты первого экрана</h3>
        <label class="field-label">Бейдж (маленькая надпись над названием)</label>
        <input class="input" id="h-badge" value="${esc(h.badge)}" placeholder="Профессиональное оборудование" />
        <label class="field-label">Название (крупный заголовок)</label>
        <input class="input" id="h-title" value="${esc(h.title)}" placeholder="SPACEXTEN" />
        <label class="field-label">Подзаголовок</label>
        <textarea class="textarea" id="h-subtitle">${esc(h.subtitle)}</textarea>
        <button class="btn btn--primary" id="save-header">Сохранить тексты</button>
      </div>

      <div class="card-block">
        <h3>Баннеры — десктоп</h3>
        <div class="size-hint">⌕ Рекомендуемый размер: <strong>1920 × 720 px</strong> (горизонтальный, ~16:6), JPG/PNG/WEBP, до 50 МБ</div>
        <div class="banner-grid" id="banners-desktop"></div>
        <label class="uploader"><input type="file" id="banner-desktop-input" accept="image/*" />Нажмите, чтобы <strong>добавить десктоп-баннер</strong></label>
      </div>

      <div class="card-block">
        <h3>Баннеры — мобильные</h3>
        <div class="size-hint">⌕ Рекомендуемый размер: <strong>1080 × 1080 px</strong> (квадрат) или 1080 × 1350 px (вертикальный), JPG/PNG/WEBP</div>
        <div class="banner-grid" id="banners-mobile"></div>
        <label class="uploader"><input type="file" id="banner-mobile-input" accept="image/*" />Нажмите, чтобы <strong>добавить мобильный баннер</strong></label>
        <p class="hint-text">Если мобильные баннеры не загружены, на телефонах показываются десктоп-баннеры.</p>
      </div>`;

    renderBannerGrid('desktop', b.desktop || []);
    renderBannerGrid('mobile', b.mobile || []);

    $('#banner-desktop-input').addEventListener('change', (e) => uploadBanner('desktop', e));
    $('#banner-mobile-input').addEventListener('change', (e) => uploadBanner('mobile', e));

    $('#save-header').addEventListener('click', async () => {
      try {
        await api('PUT', '/api/header', {
          badge: $('#h-badge').value, title: $('#h-title').value, subtitle: $('#h-subtitle').value
        });
        toast('Тексты шапки сохранены');
        await loadData();
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  function renderBannerGrid(variant, list) {
    const grid = $('#banners-' + variant);
    if (!grid) return;
    grid.innerHTML = list.length
      ? list.map((src) => `
        <div class="banner-thumb" style="background-image:url('${esc(src)}')">
          <button class="banner-thumb__remove" data-variant="${variant}" data-url="${esc(src)}" title="Удалить">×</button>
        </div>`).join('')
      : '<p class="hint-text" style="grid-column:1/-1">Баннеров пока нет.</p>';
    $$('.banner-thumb__remove', grid).forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Удалить баннер?')) return;
      try {
        const res = await api('DELETE', '/api/banners/' + btn.dataset.variant, { url: btn.dataset.url });
        DATA.banners = res;
        renderBannerGrid(variant, res[variant] || []);
        toast('Баннер удалён');
      } catch (err) { toast(err.message, 'error'); }
    }));
  }

  async function uploadBanner(variant, e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    try {
      const res = await api('POST', '/api/banners/' + variant, fd, true);
      DATA.banners = res;
      renderBannerGrid(variant, res[variant] || []);
      toast('Баннер добавлен');
    } catch (err) { toast(err.message, 'error'); }
  }

  // ========================================================
  // О КОМПАНИИ
  // ========================================================
  function renderAboutTab() {
    const a = DATA.about || {};
    const features = a.features || [];
    $('#panel').innerHTML = `
      <div class="panel-head"><div><h2>О компании</h2><p>Описание и блоки преимуществ.</p></div></div>
      <div class="card-block">
        <h3>Основной текст</h3>
        <label class="field-label">Заголовок блока</label>
        <input class="input" id="a-title" value="${esc(a.title)}" />
        <label class="field-label">Текст</label>
        <textarea class="textarea" id="a-text" style="min-height:140px">${esc(a.text)}</textarea>
      </div>
      <div class="card-block">
        <h3>Преимущества</h3>
        <p class="hint-text">До 6 блоков. Отображаются карточками под текстом.</p>
        <div id="features-list"></div>
        <button class="btn btn--outline btn--sm" id="add-feature">+ Добавить преимущество</button>
      </div>
      <button class="btn btn--primary" id="save-about">Сохранить изменения</button>`;

    function renderFeatures(list) {
      $('#features-list').innerHTML = list.map((f, i) => `
        <div class="card-block" style="padding:16px;margin-bottom:12px;background:rgba(6,9,17,.4)">
          <div class="field-row">
            <div><label class="field-label">Заголовок</label><input class="input feat-title" data-i="${i}" value="${esc(f.title)}" style="margin-bottom:0"/></div>
            <div><label class="field-label">Текст</label><input class="input feat-text" data-i="${i}" value="${esc(f.text)}" style="margin-bottom:0"/></div>
          </div>
          <button class="btn btn--danger btn--sm remove-feat" data-i="${i}" style="margin-top:12px">Удалить</button>
        </div>`).join('') || '<p class="empty-list">Преимуществ пока нет.</p>';
      $$('.remove-feat').forEach((b) => b.addEventListener('click', () => {
        working.splice(Number(b.dataset.i), 1); renderFeatures(working);
      }));
    }
    let working = features.map((f) => ({ ...f }));
    renderFeatures(working);

    $('#add-feature').addEventListener('click', () => {
      if (working.length >= 6) return toast('Максимум 6 преимуществ', 'error');
      // сохраняем текущие значения полей перед перерисовкой
      $$('.feat-title').forEach((t, i) => { if (working[i]) working[i].title = t.value; });
      $$('.feat-text').forEach((t, i) => { if (working[i]) working[i].text = t.value; });
      working.push({ title: 'Новое преимущество', text: 'Описание' });
      renderFeatures(working);
    });

    $('#save-about').addEventListener('click', async () => {
      const titles = $$('.feat-title'); const texts = $$('.feat-text');
      const out = titles.map((t, i) => ({ title: t.value, text: texts[i].value }));
      try {
        await api('PUT', '/api/about', { title: $('#a-title').value, text: $('#a-text').value, features: out });
        toast('Блок «О компании» сохранён');
        await loadData();
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // ========================================================
  // КАТАЛОГ (категории + товары)
  // ========================================================
  function catName(id) {
    const c = (DATA.productCategories || []).find((x) => x.id === id);
    return c ? c.name : '';
  }

  function renderCatalogTab() {
    const products = DATA.products || [];
    const cats = DATA.productCategories || [];
    $('#panel').innerHTML = `
      <div class="panel-head">
        <div><h2>Каталог</h2><p>Сначала создайте категории, затем добавляйте в них товары.</p></div>
        <button class="btn btn--primary" id="add-product">+ Добавить товар</button>
      </div>

      <div class="card-block">
        <h3>Категории товаров</h3>
        <p class="hint-text">На сайте посетитель выбирает категорию и видит товары именно из неё.</p>
        <div class="cat-manage" id="cat-manage"></div>
        <div class="field-row" style="grid-template-columns:1fr auto;align-items:end;margin-top:6px">
          <div><label class="field-label">Новая категория</label><input class="input" id="new-prod-cat" placeholder="Например: Мойки высокого давления" style="margin-bottom:0"/></div>
          <button class="btn btn--primary" id="add-prod-cat">Добавить</button>
        </div>
      </div>

      <div class="card-block">
        <h3>Товары</h3>
        ${products.length ? '<div class="admin-products" id="prod-list"></div>' : '<p class="empty-list">Товаров пока нет. Нажмите «Добавить товар».</p>'}
      </div>`;

    // --- категории ---
    const cm = $('#cat-manage');
    cm.innerHTML = cats.length ? '' : '<p class="hint-text">Категорий пока нет — добавьте первую ниже.</p>';
    cats.forEach((cat) => {
      const count = products.filter((p) => p.categoryId === cat.id).length;
      const row = document.createElement('div');
      row.className = 'cat-row';
      row.innerHTML = `
        <input class="input cat-name" value="${esc(cat.name)}" data-id="${cat.id}" />
        <span class="cat-row__count">${count} тов.</span>
        <button class="btn btn--outline btn--sm save-cat" data-id="${cat.id}">Сохранить</button>
        <button class="btn btn--danger btn--sm del-cat" data-id="${cat.id}">Удалить</button>`;
      cm.appendChild(row);
    });
    $$('#cat-manage .save-cat').forEach((b) => b.addEventListener('click', async () => {
      const input = $(`#cat-manage .cat-name[data-id="${b.dataset.id}"]`);
      const name = input.value.trim();
      if (!name) return toast('Введите название', 'error');
      try { await api('PUT', '/api/product-categories/' + b.dataset.id, { name }); toast('Категория сохранена'); await reloadAndRender(); }
      catch (err) { toast(err.message, 'error'); }
    }));
    $$('#cat-manage .del-cat').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Удалить категорию? Товары из неё станут «без категории».')) return;
      try { await api('DELETE', '/api/product-categories/' + b.dataset.id); toast('Категория удалена'); await reloadAndRender(); }
      catch (err) { toast(err.message, 'error'); }
    }));
    $('#add-prod-cat').addEventListener('click', async () => {
      const name = $('#new-prod-cat').value.trim();
      if (!name) return toast('Введите название категории', 'error');
      try { await api('POST', '/api/product-categories', { name }); toast('Категория добавлена'); await reloadAndRender(); }
      catch (err) { toast(err.message, 'error'); }
    });

    // --- товары ---
    if (products.length) {
      $('#prod-list').innerHTML = products.map((p) => {
        const relCount = (p.relatedIds || []).length;
        const hasInstr = p.instruction && (p.instruction.videoUrl || p.instruction.pdf || p.instruction.text);
        const plaque = p.badge === 'best' ? '<span class="mini-plaque mini-plaque--best">Лучший выбор</span>'
          : p.badge === 'sale' ? '<span class="mini-plaque mini-plaque--sale">Распродажа</span>' : '';
        const cn = catName(p.categoryId);
        return `
        <div class="admin-product">
          <div class="admin-product__img" style="${p.images && p.images[0] ? `background-image:url('${p.images[0]}')` : ''}"></div>
          <div>
            <div class="admin-product__name">${esc(p.name)} ${plaque}</div>
            ${p.price ? `<div class="admin-product__price">${esc(p.price)} ${esc(p.currency || '₽')}</div>` : ''}
            <div class="admin-product__meta">${cn ? '🗂 ' + esc(cn) + ' · ' : '<span style="color:var(--danger)">без категории</span> · '}${(p.images || []).length} фото · ${relCount} запч. · ${hasInstr ? 'инструкция есть' : 'без инструкции'}</div>
          </div>
          <div class="admin-product__actions">
            <button class="btn btn--outline btn--sm edit-prod" data-id="${p.id}">Изменить</button>
            <button class="btn btn--danger btn--sm del-prod" data-id="${p.id}">Удалить</button>
          </div>
        </div>`;
      }).join('');

      $$('.edit-prod').forEach((b) => b.addEventListener('click', () => openProductForm(b.dataset.id)));
      $$('.del-prod').forEach((b) => b.addEventListener('click', async () => {
        if (!confirm('Удалить товар? Действие необратимо.')) return;
        try { await api('DELETE', '/api/products/' + b.dataset.id); toast('Товар удалён'); await reloadAndRender(); }
        catch (err) { toast(err.message, 'error'); }
      }));
    }

    $('#add-product').addEventListener('click', () => {
      if (!(DATA.productCategories || []).length) {
        if (!confirm('Категорий ещё нет. Товар можно создать, но без категории он попадёт в раздел «Прочее». Продолжить?')) return;
      }
      openProductForm(null);
    });
  }

  // ---------- Форма товара ----------
  let formState = null;

  function openProductForm(id) {
    const products = DATA.products || [];
    const cats = DATA.productCategories || [];
    const product = id ? products.find((p) => p.id === id) : null;
    formState = {
      id,
      keptImages: product ? [...(product.images || [])] : [],
      newImages: [],
      pdfFile: null,
      currentPdf: product && product.instruction ? product.instruction.pdf : '',
      removePdf: false,
      related: new Set(product ? (product.relatedIds || []) : [])
    };

    const others = products.filter((p) => p.id !== id);
    const badge = product ? product.badge : '';
    const orderUrl = product ? (product.orderUrl || '') : '';
    const instrText = product && product.instruction ? (product.instruction.text || '') : '';

    const modal = document.createElement('div');
    modal.className = 'form-modal open';
    modal.id = 'product-form-modal';
    modal.innerHTML = `
      <div class="form-modal__backdrop" data-fclose></div>
      <div class="form-modal__dialog">
        <h2>${id ? 'Редактирование товара' : 'Новый товар'}</h2>

        <label class="field-label">Название</label>
        <input class="input" id="f-name" value="${product ? esc(product.name) : ''}" placeholder="Например: Мойка высокого давления X200" />

        <div class="field-row">
          <div>
            <label class="field-label">Категория</label>
            <select class="select" id="f-category">
              <option value="">— без категории —</option>
              ${cats.map((c) => `<option value="${c.id}" ${product && product.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="field-label">Плашка</label>
            <select class="select" id="f-badge">
              <option value="" ${badge === '' ? 'selected' : ''}>Без плашки</option>
              <option value="best" ${badge === 'best' ? 'selected' : ''}>★ Лучший выбор</option>
              <option value="sale" ${badge === 'sale' ? 'selected' : ''}>% Распродажа</option>
            </select>
          </div>
        </div>

        <div class="field-row">
          <div><label class="field-label">Цена</label><input class="input" id="f-price" value="${product ? esc(product.price) : ''}" placeholder="15000" /></div>
          <div><label class="field-label">Валюта</label><input class="input" id="f-currency" value="${product ? esc(product.currency || '₽') : '₽'}" /></div>
        </div>

        <label class="field-label">Описание</label>
        <textarea class="textarea" id="f-desc" placeholder="Характеристики, комплектация...">${product ? esc(product.description) : ''}</textarea>

        <label class="field-label">Фотографии (до 5)</label>
        <div class="size-hint">⌕ Рекомендуемый размер фото: <strong>1000 × 1000 px</strong> (квадрат), одинаковый формат для всех фото, JPG/PNG/WEBP</div>
        <div class="thumbs" id="f-thumbs"></div>
        <label class="uploader"><input type="file" id="f-images" accept="image/*" multiple />Нажмите, чтобы <strong>добавить фото</strong></label>

        <label class="field-label">Ссылка «Заказать товар» (мессенджер)</label>
        <input class="input" id="f-order" value="${esc(orderUrl)}" placeholder="https://t.me/ваш_аккаунт или https://wa.me/79990000000" />
        <p class="hint-text">Если оставить пустым — используется общая ссылка из «Настроек». Кнопка откроет её в новой вкладке.</p>

        <div class="card-block" style="padding:18px;background:rgba(6,9,17,.4)">
          <h3 style="font-size:1.02rem">Инструкция к товару</h3>
          <label class="field-label">Видео-инструкция — ссылка</label>
          <input class="input" id="f-video" value="${product && product.instruction ? esc(product.instruction.videoUrl) : ''}" placeholder="YouTube / Vimeo / прямая ссылка на mp4" />
          <label class="field-label">Текстовая инструкция</label>
          <textarea class="textarea" id="f-instr-text" placeholder="Пошаговая инструкция текстом (необязательно)">${esc(instrText)}</textarea>
          <label class="field-label">PDF-инструкция (для скачивания)</label>
          <div id="f-pdf-state"></div>
          <label class="uploader"><input type="file" id="f-pdf" accept="application/pdf" />Загрузить <strong>PDF-инструкцию</strong></label>
        </div>

        <label class="field-label">Дополнительные товары / запчасти</label>
        <p class="hint-text">Отметьте товары, которые предложить покупателю вместе с этим.</p>
        <div class="rel-grid" id="f-related">
          ${others.length ? others.map((o) => `
            <label class="rel-option ${formState.related.has(o.id) ? 'checked' : ''}">
              <input type="checkbox" value="${o.id}" ${formState.related.has(o.id) ? 'checked' : ''}/>
              <span>${esc(o.name)}</span>
            </label>`).join('') : '<p class="hint-text" style="grid-column:1/-1">Сначала добавьте другие товары, чтобы привязать их.</p>'}
        </div>

        <div class="btn-row" style="margin-top:18px">
          <button class="btn btn--primary" id="f-save">${id ? 'Сохранить' : 'Создать товар'}</button>
          <button class="btn btn--outline" data-fclose>Отмена</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';

    modal.addEventListener('click', (e) => {
      if (e.target.matches('[data-fclose]')) closeProductForm();
    });

    renderThumbs();
    renderPdfState();

    $('#f-images').addEventListener('change', (e) => {
      const files = Array.from(e.target.files);
      const total = formState.keptImages.length + formState.newImages.length;
      const allowed = 5 - total;
      if (allowed <= 0) { toast('Максимум 5 фото', 'error'); e.target.value = ''; return; }
      formState.newImages.push(...files.slice(0, allowed));
      e.target.value = '';
      renderThumbs();
    });

    $('#f-pdf').addEventListener('change', (e) => {
      formState.pdfFile = e.target.files[0] || null;
      formState.removePdf = false;
      renderPdfState();
    });

    $$('#f-related input').forEach((cb) => cb.addEventListener('change', () => {
      cb.closest('.rel-option').classList.toggle('checked', cb.checked);
      if (cb.checked) formState.related.add(cb.value); else formState.related.delete(cb.value);
    }));

    $('#f-save').addEventListener('click', saveProduct);
  }

  function renderThumbs() {
    const wrap = $('#f-thumbs');
    if (!wrap) return;
    let html = '';
    formState.keptImages.forEach((src, i) => {
      html += `<div class="thumb" style="background-image:url('${src}')"><button class="thumb__remove" data-type="kept" data-i="${i}">×</button></div>`;
    });
    formState.newImages.forEach((file, i) => {
      const url = URL.createObjectURL(file);
      html += `<div class="thumb" style="background-image:url('${url}')"><button class="thumb__remove" data-type="new" data-i="${i}">×</button></div>`;
    });
    wrap.innerHTML = html || '<p class="hint-text">Фото пока не добавлены.</p>';
    $$('#f-thumbs .thumb__remove').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.i);
      if (b.dataset.type === 'kept') formState.keptImages.splice(i, 1);
      else formState.newImages.splice(i, 1);
      renderThumbs();
    }));
  }

  function renderPdfState() {
    const el = $('#f-pdf-state');
    if (!el) return;
    if (formState.pdfFile) {
      el.innerHTML = `<div class="instr-item"><span class="instr-item__title">Новый файл: ${esc(formState.pdfFile.name)}</span>
        <button class="btn btn--danger btn--sm" id="pdf-clear" style="margin-left:auto">Убрать</button></div>`;
      $('#pdf-clear').addEventListener('click', () => { formState.pdfFile = null; $('#f-pdf').value = ''; renderPdfState(); });
    } else if (formState.currentPdf && !formState.removePdf) {
      el.innerHTML = `<div class="instr-item"><span class="instr-item__title">Текущий PDF загружен</span>
        <a class="btn btn--outline btn--sm" href="${esc(formState.currentPdf)}" target="_blank" style="margin-left:auto">Открыть</a>
        <button class="btn btn--danger btn--sm" id="pdf-remove">Удалить</button></div>`;
      $('#pdf-remove').addEventListener('click', () => { formState.removePdf = true; renderPdfState(); });
    } else {
      el.innerHTML = `<p class="hint-text">PDF не прикреплён.</p>`;
    }
  }

  async function saveProduct() {
    const name = $('#f-name').value.trim();
    if (!name) return toast('Введите название товара', 'error');

    const fd = new FormData();
    fd.append('name', name);
    fd.append('price', $('#f-price').value.trim());
    fd.append('currency', $('#f-currency').value.trim() || '₽');
    fd.append('categoryId', $('#f-category').value);
    fd.append('badge', $('#f-badge').value);
    fd.append('description', $('#f-desc').value);
    fd.append('orderUrl', $('#f-order').value.trim());
    fd.append('videoUrl', $('#f-video').value.trim());
    fd.append('instructionText', $('#f-instr-text').value);
    fd.append('relatedIds', JSON.stringify(Array.from(formState.related)));
    formState.newImages.forEach((f) => fd.append('images', f));
    if (formState.pdfFile) fd.append('pdf', formState.pdfFile);

    const saveBtn = $('#f-save');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Сохраняем…'; }
    try {
      if (formState.id) {
        fd.append('existingImages', JSON.stringify(formState.keptImages));
        if (formState.removePdf) fd.append('removePdf', 'true');
        await api('PUT', '/api/products/' + formState.id, fd, true);
        toast('Товар обновлён');
      } else {
        await api('POST', '/api/products', fd, true);
        toast('Товар создан');
      }
      closeProductForm();
      await reloadAndRender();
    } catch (err) {
      toast(err.message, 'error');
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = formState.id ? 'Сохранить' : 'Создать товар'; }
    }
  }

  function closeProductForm() {
    const m = $('#product-form-modal');
    if (m) m.remove();
    document.body.style.overflow = '';
    formState = null;
  }

  // ========================================================
  // ИНСТРУКЦИИ
  // ========================================================
  function renderInstructionsTab() {
    const cats = DATA.instructionCategories || [];
    $('#panel').innerHTML = `
      <div class="panel-head">
        <div><h2>Инструкции</h2><p>Категории и инструкции внутри них (видео, текст и/или PDF).</p></div>
      </div>
      <div class="card-block">
        <h3>Новая категория</h3>
        <div class="field-row" style="grid-template-columns:1fr auto;align-items:end">
          <div><label class="field-label">Название категории</label><input class="input" id="new-cat" placeholder="Например: Мойки высокого давления" style="margin-bottom:0"/></div>
          <button class="btn btn--primary" id="add-cat">Добавить</button>
        </div>
      </div>
      <div id="cats-list">${cats.length ? '' : '<p class="empty-list">Категорий пока нет.</p>'}</div>`;

    const list = $('#cats-list');
    cats.forEach((cat) => list.appendChild(buildCategoryBlock(cat)));

    $('#add-cat').addEventListener('click', async () => {
      const name = $('#new-cat').value.trim();
      if (!name) return toast('Введите название', 'error');
      try { await api('POST', '/api/instruction-categories', { name }); toast('Категория добавлена'); await reloadAndRender(); }
      catch (err) { toast(err.message, 'error'); }
    });
  }

  function buildCategoryBlock(cat) {
    const el = document.createElement('div');
    el.className = 'instr-cat';
    el.innerHTML = `
      <div class="instr-cat__head">
        <input class="input" value="${esc(cat.name)}" data-cat="${cat.id}" />
        <button class="btn btn--outline btn--sm save-cat" data-id="${cat.id}">Сохранить имя</button>
        <button class="btn btn--danger btn--sm del-cat" data-id="${cat.id}">Удалить</button>
      </div>
      <div class="instr-items">
        ${(cat.items || []).length ? (cat.items || []).map((it) => {
          const kinds = [];
          if (it.videoUrl) kinds.push('🎬 видео');
          if (it.text && it.text.trim()) kinds.push('📝 текст');
          if (it.pdf) kinds.push('📄 PDF');
          return `
          <div class="instr-item">
            <span class="instr-item__title">${esc(it.title)}</span>
            <span class="instr-item__meta">${kinds.join(' · ')}</span>
            <button class="btn btn--danger btn--sm del-item" data-cat="${cat.id}" data-item="${it.id}" style="margin-left:auto">Удалить</button>
          </div>`;
        }).join('') : '<p class="hint-text">В категории пока нет инструкций.</p>'}
      </div>
      <div class="instr-add">
        <label class="field-label">Добавить инструкцию</label>
        <input class="input it-title" placeholder="Название (напр. Запуск и первое использование)" />
        <input class="input it-video" placeholder="Ссылка на видео (необязательно)" />
        <textarea class="textarea it-text" placeholder="Текстовая инструкция (необязательно)" style="min-height:80px"></textarea>
        <label class="uploader"><input type="file" class="it-pdf" accept="application/pdf" />Прикрепить <strong>PDF</strong> (необязательно)</label>
        <button class="btn btn--primary btn--sm add-item" data-id="${cat.id}">Добавить в категорию</button>
      </div>`;

    el.querySelector('.save-cat').addEventListener('click', async () => {
      const name = el.querySelector(`[data-cat="${cat.id}"]`).value.trim();
      if (!name) return toast('Введите название', 'error');
      try { await api('PUT', '/api/instruction-categories/' + cat.id, { name }); toast('Название сохранено'); await loadData(); }
      catch (err) { toast(err.message, 'error'); }
    });
    el.querySelector('.del-cat').addEventListener('click', async () => {
      if (!confirm('Удалить категорию со всеми инструкциями?')) return;
      try { await api('DELETE', '/api/instruction-categories/' + cat.id); toast('Категория удалена'); await reloadAndRender(); }
      catch (err) { toast(err.message, 'error'); }
    });
    el.querySelectorAll('.del-item').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Удалить инструкцию?')) return;
      try { await api('DELETE', `/api/instruction-categories/${b.dataset.cat}/items/${b.dataset.item}`); toast('Инструкция удалена'); await reloadAndRender(); }
      catch (err) { toast(err.message, 'error'); }
    }));
    el.querySelector('.add-item').addEventListener('click', async () => {
      const title = el.querySelector('.it-title').value.trim();
      const video = el.querySelector('.it-video').value.trim();
      const text = el.querySelector('.it-text').value.trim();
      const pdf = el.querySelector('.it-pdf').files[0];
      if (!title) return toast('Введите название инструкции', 'error');
      if (!video && !pdf && !text) return toast('Добавьте видео, текст или PDF', 'error');
      const fd = new FormData();
      fd.append('title', title);
      fd.append('videoUrl', video);
      fd.append('text', text);
      if (pdf) fd.append('pdf', pdf);
      try { await api('POST', `/api/instruction-categories/${cat.id}/items`, fd, true); toast('Инструкция добавлена'); await reloadAndRender(); }
      catch (err) { toast(err.message, 'error'); }
    });
    return el;
  }

  // ========================================================
  // ЗАЯВКИ
  // ========================================================
  async function renderLeadsTab() {
    $('#panel').innerHTML = `
      <div class="panel-head">
        <div><h2>Заявки на оптовый прайс</h2><p>Обращения с сайта: телефон, город, комментарий и дата.</p></div>
        <button class="btn btn--outline btn--sm" id="refresh-leads">Обновить</button>
      </div>
      <div id="leads-wrap"><p class="hint-text">Загрузка…</p></div>`;

    $('#refresh-leads').addEventListener('click', async () => { await loadLeads(); paintLeads(); });
    await loadLeads();
    paintLeads();
  }

  function paintLeads() {
    const wrap = $('#leads-wrap');
    if (!wrap) return;
    if (!LEADS.length) { wrap.innerHTML = '<p class="empty-list">Заявок пока нет.</p>'; return; }
    wrap.innerHTML = `<div class="leads-list">${LEADS.map((l) => {
      const d = new Date(l.createdAt);
      const date = d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      const tel = String(l.phone).replace(/[^+\d]/g, '');
      return `
      <div class="lead">
        <div class="lead__main">
          <div class="lead__phone"><a href="tel:${esc(tel)}">${esc(l.phone)}</a></div>
          ${l.city ? `<div class="lead__city">📍 ${esc(l.city)}</div>` : ''}
          ${l.comment ? `<div class="lead__comment">${esc(l.comment)}</div>` : ''}
          <div class="lead__date">🕑 ${esc(date)}</div>
        </div>
        <button class="btn btn--danger btn--sm lead__del" data-id="${l.id}">Удалить</button>
      </div>`;
    }).join('')}</div>`;

    $$('.lead__del').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Удалить заявку?')) return;
      try {
        await api('DELETE', '/api/leads/' + b.dataset.id);
        LEADS = LEADS.filter((l) => l.id !== b.dataset.id);
        updateLeadsBadge();
        paintLeads();
        toast('Заявка удалена');
      } catch (err) { toast(err.message, 'error'); }
    }));
  }

  // ========================================================
  // КОНТАКТЫ
  // ========================================================
  function renderContactsTab() {
    const c = DATA.contacts || {};
    const f = (id, label, val, ph = '') => `
      <label class="field-label">${label}</label>
      <input class="input" id="${id}" value="${esc(val)}" placeholder="${ph}" />`;
    $('#panel').innerHTML = `
      <div class="panel-head"><div><h2>Контакты</h2><p>Данные отображаются в блоке «Контакты».</p></div></div>
      <div class="card-block">
        <h3>Контактные данные</h3>
        ${f('c-address', 'Адрес', c.address)}
        ${f('c-phone', 'Телефон', c.phone, '+7 (900) 000-00-00')}
        ${f('c-email', 'E-mail', c.email)}
        ${f('c-telegram', 'Telegram (логин или ссылка)', c.telegram, '@spacexten')}
        ${f('c-whatsapp', 'WhatsApp (номер или ссылка)', c.whatsapp, '79000000000')}
        ${f('c-hours', 'Часы работы', c.hours, 'Пн–Пт: 9:00–19:00')}
        <label class="field-label">Подпись над контактами</label>
        <textarea class="textarea" id="c-note">${esc(c.note)}</textarea>
        <button class="btn btn--primary" id="save-contacts">Сохранить контакты</button>
      </div>`;

    $('#save-contacts').addEventListener('click', async () => {
      const body = {
        address: $('#c-address').value, phone: $('#c-phone').value, email: $('#c-email').value,
        telegram: $('#c-telegram').value, whatsapp: $('#c-whatsapp').value, hours: $('#c-hours').value,
        note: $('#c-note').value
      };
      try { await api('PUT', '/api/contacts', body); toast('Контакты сохранены'); await loadData(); }
      catch (err) { toast(err.message, 'error'); }
    });
  }

  // ========================================================
  // НАСТРОЙКИ
  // ========================================================
  function renderSettingsTab() {
    const s = DATA.site || {};
    const theme = s.theme === 'light' ? 'light' : 'dark';
    $('#panel').innerHTML = `
      <div class="panel-head"><div><h2>Настройки</h2><p>Тема оформления и общая ссылка для заказа.</p></div></div>

      <div class="card-block">
        <h3>Тема сайта</h3>
        <p class="hint-text">Переключение применяется ко всему сайту сразу.</p>
        <div class="theme-switch">
          <button class="theme-opt ${theme === 'dark' ? 'active' : ''}" data-theme="dark">
            <div class="theme-opt__title">🌙 Тёмная (космос)</div>
            <div class="theme-opt__desc">Тёмный фон, синие акценты, анимированные звёзды.</div>
            <div class="theme-swatch theme-swatch--dark"></div>
          </button>
          <button class="theme-opt ${theme === 'light' ? 'active' : ''}" data-theme="light">
            <div class="theme-opt__title">☀️ Светлая</div>
            <div class="theme-opt__desc">Светлый фон, мягкие тона, без звёзд.</div>
            <div class="theme-swatch theme-swatch--light"></div>
          </button>
        </div>
      </div>

      <div class="card-block">
        <h3>Общая ссылка «Заказать товар»</h3>
        <p class="hint-text">Используется, если у товара не задана собственная ссылка. Обычно — ваш Telegram или WhatsApp.</p>
        <label class="field-label">Ссылка (мессенджер)</label>
        <input class="input" id="s-order" value="${esc(s.orderUrl || '')}" placeholder="https://t.me/ваш_аккаунт или https://wa.me/79990000000" />
        <button class="btn btn--primary" id="save-order">Сохранить ссылку</button>
      </div>`;

    $$('.theme-opt').forEach((b) => b.addEventListener('click', async () => {
      const newTheme = b.dataset.theme;
      $$('.theme-opt').forEach((x) => x.classList.toggle('active', x === b));
      try {
        const res = await api('PUT', '/api/site', { theme: newTheme });
        DATA.site = res;
        toast('Тема сайта обновлена: ' + (newTheme === 'light' ? 'светлая' : 'тёмная'));
      } catch (err) { toast(err.message, 'error'); }
    }));

    $('#save-order').addEventListener('click', async () => {
      try {
        const res = await api('PUT', '/api/site', { orderUrl: $('#s-order').value.trim() });
        DATA.site = res;
        toast('Ссылка сохранена');
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // ---------- Старт ----------
  async function boot() {
    if (token) {
      try { await api('GET', '/api/me'); enterApp(); return; }
      catch (e) { /* токен невалиден */ }
    }
    $('#login-screen').style.display = 'grid';
  }
  boot();
})();
