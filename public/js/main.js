(function () {
  'use strict';

  let DATA = null;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function formatPrice(price, currency) {
    if (price === '' || price == null) return '';
    const num = String(price).replace(/\s/g, '');
    if (/^\d+$/.test(num)) {
      return Number(num).toLocaleString('ru-RU') + ' ' + (currency || '₽');
    }
    return esc(price) + (currency ? ' ' + esc(currency) : '');
  }

  function toEmbed(url) {
    if (!url) return null;
    const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    if (yt) return { type: 'iframe', src: 'https://www.youtube.com/embed/' + yt[1] };
    const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vm) return { type: 'iframe', src: 'https://player.vimeo.com/video/' + vm[1] };
    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) return { type: 'video', src: url };
    if (/\.pdf(\?.*)?$/i.test(url)) return { type: 'pdf', src: url };
    return { type: 'iframe', src: url };
  }

  function normalizeLink(val, base) {
    if (/^https?:\/\//i.test(val)) return val;
    if (base.includes('wa.me')) return base + val.replace(/[^\d]/g, '');
    return base + val.replace(/^@/, '');
  }

  // ---------- Загрузка данных ----------
  async function loadData() {
    try {
      const res = await fetch('/api/data');
      DATA = await res.json();
      applyTheme();
      render();
    } catch (e) {
      console.error('Не удалось загрузить данные', e);
    }
  }

  function applyTheme() {
    const theme = (DATA.site && DATA.site.theme) === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    if (window.SpaceBG) {
      if (theme === 'light') window.SpaceBG.disable();
      else window.SpaceBG.enable();
    }
  }

  function render() {
    renderHeader();
    renderBanners();
    renderAbout();
    renderCatalog();
    renderInstructions();
    renderContacts();
    initReveal();
  }

  // ---------- Шапка ----------
  function renderHeader() {
    const h = DATA.header || {};
    const title = (DATA.site && DATA.site.title) || 'SPACEXTEN';
    $('#brand-name').textContent = title;
    $('#hero-badge').textContent = h.badge || '';
    $('#hero-badge').style.display = h.badge ? '' : 'none';
    $('#hero-title').textContent = h.title || title;
    $('#hero-subtitle').textContent = h.subtitle || '';
    document.title = title + ' — профессиональное оборудование';
  }

  // ---------- Баннеры (слайдер) ----------
  let slider = { timer: null, idx: 0, slides: [], variant: '' };

  function pickBannerSet() {
    const b = DATA.banners || { desktop: [], mobile: [] };
    const isMobile = window.matchMedia('(max-width: 680px)').matches;
    const primary = isMobile ? b.mobile : b.desktop;
    const fallback = isMobile ? b.desktop : b.mobile;
    const list = (primary && primary.length) ? primary : (fallback || []);
    return { list, variant: isMobile ? 'mobile' : 'desktop' };
  }

  function renderBanners() {
    const { list, variant } = pickBannerSet();
    const sliderEl = $('#banner-slider');
    const track = $('#slider-track');
    const dots = $('#slider-dots');

    if (slider.timer) { clearInterval(slider.timer); slider.timer = null; }
    slider.idx = 0;
    slider.slides = list;
    slider.variant = variant;

    if (!list.length) {
      // Нет баннеров — показываем стильную заглушку (или фон из шапки)
      const h = DATA.header || {};
      sliderEl.classList.add('slider--placeholder');
      track.innerHTML = `<div class="slide slide--placeholder" style="${h.image ? `background-image:linear-gradient(135deg,rgba(6,9,17,.35),rgba(6,9,17,.55)),url('${esc(h.image)}')` : ''}">
        <span>SPACEXTEN</span>
      </div>`;
      dots.innerHTML = '';
      $('#slider-prev').style.display = 'none';
      $('#slider-next').style.display = 'none';
      return;
    }

    sliderEl.classList.remove('slider--placeholder');
    track.innerHTML = list.map((src) =>
      `<div class="slide" style="background-image:url('${esc(src)}')"></div>`).join('');
    dots.innerHTML = list.length > 1
      ? list.map((_, i) => `<button class="slider__dot ${i === 0 ? 'active' : ''}" data-i="${i}" aria-label="Слайд ${i + 1}"></button>`).join('')
      : '';
    const showArrows = list.length > 1;
    $('#slider-prev').style.display = showArrows ? '' : 'none';
    $('#slider-next').style.display = showArrows ? '' : 'none';

    function go(n) {
      slider.idx = (n + list.length) % list.length;
      track.style.transform = `translateX(-${slider.idx * 100}%)`;
      $$('#slider-dots .slider__dot').forEach((d, i) => d.classList.toggle('active', i === slider.idx));
    }
    function next() { go(slider.idx + 1); }
    function prev() { go(slider.idx - 1); }

    $('#slider-next').onclick = () => { next(); restart(); };
    $('#slider-prev').onclick = () => { prev(); restart(); };
    $$('#slider-dots .slider__dot').forEach((d) =>
      d.addEventListener('click', () => { go(Number(d.dataset.i)); restart(); }));

    function restart() {
      if (slider.timer) clearInterval(slider.timer);
      if (list.length > 1) slider.timer = setInterval(next, 5000);
    }
    restart();
    go(0);
  }

  // ---------- О компании ----------
  function renderAbout() {
    const a = DATA.about || {};
    $('#about-title').textContent = a.title || 'О компании';
    $('#about-text').textContent = a.text || '';
    const icons = ['◆', '✦', '◇', '✧', '◈', '✶'];
    $('#about-features').innerHTML = (a.features || []).map((f, i) => `
      <div class="feature reveal">
        <div class="feature__icon">${icons[i % icons.length]}</div>
        <h3>${esc(f.title)}</h3>
        <p>${esc(f.text)}</p>
      </div>`).join('');
  }

  // ---------- Каталог (категории + сетка) ----------
  let activeCatId = '__all';

  function renderCatalog() {
    const products = DATA.products || [];
    const cats = DATA.productCategories || [];
    $('#catalog-empty').hidden = products.length > 0;

    // Чипы категорий: «Все» + категории (+ «Без категории», если есть такие товары)
    const chips = [{ id: '__all', name: 'Все товары' }];
    cats.forEach((c) => chips.push({ id: c.id, name: c.name }));
    const hasUncat = products.some((p) => !p.categoryId || !cats.some((c) => c.id === p.categoryId));
    if (hasUncat && cats.length) chips.push({ id: '__none', name: 'Прочее' });

    // Если выбранная категория исчезла — вернуться к «Все»
    if (!chips.some((c) => c.id === activeCatId)) activeCatId = '__all';

    const chipsEl = $('#catalog-chips');
    chipsEl.innerHTML = cats.length
      ? chips.map((c) => {
          const count = countInCat(c.id, products, cats);
          return `<button class="chip ${c.id === activeCatId ? 'chip--active' : ''}" data-cat="${esc(c.id)}" role="tab">
            ${esc(c.name)}<span class="chip__count">${count}</span>
          </button>`;
        }).join('')
      : '';

    $$('#catalog-chips .chip').forEach((ch) => ch.addEventListener('click', () => {
      activeCatId = ch.dataset.cat;
      renderCatalog();
    }));

    renderCatalogGrid(products, cats);
  }

  function countInCat(catId, products, cats) {
    if (catId === '__all') return products.length;
    if (catId === '__none') return products.filter((p) => !p.categoryId || !cats.some((c) => c.id === p.categoryId)).length;
    return products.filter((p) => p.categoryId === catId).length;
  }

  function renderCatalogGrid(products, cats) {
    const grid = $('#catalog-grid');
    let list = products;
    if (activeCatId === '__none') {
      list = products.filter((p) => !p.categoryId || !cats.some((c) => c.id === p.categoryId));
    } else if (activeCatId !== '__all') {
      list = products.filter((p) => p.categoryId === activeCatId);
    }

    if (!list.length) {
      grid.innerHTML = products.length
        ? '<p class="empty-note">В этой категории пока нет товаров.</p>'
        : '';
      return;
    }

    grid.innerHTML = list.map((p, i) => {
      const img = (p.images && p.images[0]) || '';
      const relCount = (p.relatedIds || []).filter((id) => products.some((x) => x.id === id)).length;
      const hasInstr = !!(p.instruction && (p.instruction.videoUrl || p.instruction.pdf || p.instruction.text));
      const badge = p.badge === 'best'
        ? '<span class="card__plaque card__plaque--best">Лучший выбор</span>'
        : p.badge === 'sale'
        ? '<span class="card__plaque card__plaque--sale">Распродажа</span>'
        : '';
      const tags = [];
      if (relCount) tags.push(`<span class="card__tag">+${relCount} запчасти</span>`);
      if (hasInstr) tags.push(`<span class="card__tag">Инструкция</span>`);
      return `
      <article class="card reveal" data-id="${p.id}" style="animation-delay:${Math.min(i, 8) * 60}ms">
        <div class="card__inner">
          <div class="card__face card__front">
            ${badge}
            <div class="card__img" style="${img ? `background-image:url('${esc(img)}')` : ''}"></div>
            ${p.images && p.images.length > 1 ? `<span class="card__badge-count">${p.images.length} фото</span>` : ''}
            <div class="card__info">
              <h3 class="card__name">${esc(p.name)}</h3>
              ${p.price ? `<div class="card__price">${formatPrice(p.price, p.currency)}</div>` : ''}
            </div>
          </div>
          <div class="card__face card__back">
            ${badge}
            <h3 class="card__name">${esc(p.name)}</h3>
            ${tags.length ? `<div class="card__tags">${tags.join('')}</div>` : ''}
            <p class="card__desc">${esc((p.description || '').slice(0, 170))}${(p.description || '').length > 170 ? '…' : ''}</p>
            <span class="card__cta">Открыть подробнее →</span>
          </div>
        </div>
      </article>`;
    }).join('');

    $$('.card', grid).forEach((card) => {
      card.addEventListener('click', () => openProduct(card.dataset.id));
    });
    // переинициализируем reveal для новых карточек
    initReveal();
  }

  // ---------- Модалка товара ----------
  function getOrderUrl(p) {
    return (p && p.orderUrl) || (DATA.site && DATA.site.orderUrl) || '';
  }

  function openProduct(id) {
    const products = DATA.products || [];
    const p = products.find((x) => x.id === id);
    if (!p) return;
    const imgs = p.images && p.images.length ? p.images : [];
    const related = (p.relatedIds || [])
      .map((rid) => products.find((x) => x.id === rid))
      .filter(Boolean);
    const hasInstr = !!(p.instruction && (p.instruction.videoUrl || p.instruction.pdf || p.instruction.text));
    const orderUrl = getOrderUrl(p);

    const badge = p.badge === 'best'
      ? '<span class="pm__plaque pm__plaque--best">Лучший выбор</span>'
      : p.badge === 'sale'
      ? '<span class="pm__plaque pm__plaque--sale">Распродажа</span>'
      : '';

    const slides = imgs.length
      ? imgs.map((src) => `<div class="pm__slide" style="background-image:url('${esc(src)}')"></div>`).join('')
      : `<div class="pm__slide pm__slide--empty"></div>`;

    const dots = imgs.length > 1
      ? `<div class="pm__dots">${imgs.map((_, i) => `<button class="pm__dot ${i === 0 ? 'active' : ''}" data-i="${i}"></button>`).join('')}</div>`
      : '';
    const arrows = imgs.length > 1
      ? `<button class="pm__arrow pm__arrow--prev" data-dir="-1">‹</button>
         <button class="pm__arrow pm__arrow--next" data-dir="1">›</button>` : '';

    const relatedHtml = related.length ? `
      <div class="pm__section-title">Дополнительные товары и запчасти</div>
      <div class="pm__related">
        ${related.map((r) => `
          <div class="pm__rel-card" data-rel="${r.id}">
            <div class="pm__rel-img" style="${r.images && r.images[0] ? `background-image:url('${esc(r.images[0])}')` : ''}"></div>
            <div>
              <div class="pm__rel-name">${esc(r.name)}</div>
              ${r.price ? `<div class="pm__rel-price">${formatPrice(r.price, r.currency)}</div>` : ''}
            </div>
          </div>`).join('')}
      </div>` : '';

    const orderBtn = orderUrl
      ? `<a class="btn btn--primary" id="pm-order" href="${esc(orderUrl)}" target="_blank" rel="noopener">Заказать товар</a>`
      : `<a class="btn btn--primary" href="#contacts" data-close>Заказать товар</a>`;

    $('#product-modal-body').innerHTML = `
      <div class="pm__carousel">
        ${badge}
        <div class="pm__slides">${slides}</div>
        ${arrows}${dots}
      </div>
      <div class="pm__content">
        <h2 class="pm__title">${esc(p.name)}</h2>
        ${p.price ? `<div class="pm__price">${formatPrice(p.price, p.currency)}</div>` : ''}
        ${p.description ? `<p class="pm__desc">${esc(p.description)}</p>` : ''}
        <div class="pm__actions">
          ${orderBtn}
          ${hasInstr ? `<button class="btn btn--ghost" id="pm-instr">Инструкция к товару</button>` : ''}
        </div>
        ${relatedHtml}
      </div>`;

    let idx = 0;
    const slidesEl = $('#product-modal-body .pm__slides');
    function go(n) {
      idx = (n + imgs.length) % imgs.length;
      slidesEl.style.transform = `translateX(-${idx * 100}%)`;
      $$('#product-modal-body .pm__dot').forEach((d, i) => d.classList.toggle('active', i === idx));
    }
    $$('#product-modal-body .pm__arrow').forEach((a) =>
      a.addEventListener('click', () => go(idx + Number(a.dataset.dir))));
    $$('#product-modal-body .pm__dot').forEach((d) =>
      d.addEventListener('click', () => go(Number(d.dataset.i))));

    const instrBtn = $('#pm-instr');
    if (instrBtn) instrBtn.addEventListener('click', () => openViewer(p.name, p.instruction));

    $$('#product-modal-body .pm__rel-card').forEach((c) =>
      c.addEventListener('click', () => { closeModal($('#product-modal')); setTimeout(() => openProduct(c.dataset.rel), 160); }));

    openModal($('#product-modal'));
  }

  // ---------- Просмотр инструкции (выбор: видео / текст / PDF) ----------
  function openViewer(title, instruction) {
    const ins = instruction || {};
    const hasVideo = !!ins.videoUrl;
    const hasText = !!(ins.text && ins.text.trim());
    const hasPdf = !!ins.pdf;

    const tabs = [];
    if (hasVideo) tabs.push({ key: 'video', label: '▶ Видео-инструкция' });
    if (hasText) tabs.push({ key: 'text', label: '📄 Текстовая инструкция' });
    if (hasPdf) tabs.push({ key: 'pdf', label: '⤓ PDF-инструкция' });

    const head = `<h3 class="viewer__title">${esc(title)} — инструкция</h3>`;
    const tabsHtml = tabs.length > 1
      ? `<div class="viewer__tabs">${tabs.map((t, i) =>
          `<button class="viewer__tab ${i === 0 ? 'active' : ''}" data-key="${t.key}">${t.label}</button>`).join('')}</div>`
      : '';

    $('#viewer-modal-body').innerHTML = `${head}${tabsHtml}<div class="viewer__stage" id="viewer-stage"></div>`;

    function showPane(key) {
      const stage = $('#viewer-stage');
      if (key === 'video') {
        const v = toEmbed(ins.videoUrl);
        if (v && v.type === 'video') stage.innerHTML = `<video class="viewer__video" controls src="${esc(v.src)}"></video>`;
        else if (v && v.type === 'pdf') stage.innerHTML = `<iframe class="viewer__frame" src="${esc(v.src)}"></iframe>`;
        else if (v) stage.innerHTML = `<iframe class="viewer__video" src="${esc(v.src)}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
        else stage.innerHTML = `<div class="viewer__pad"><p class="viewer__muted">Видео недоступно.</p></div>`;
      } else if (key === 'text') {
        stage.innerHTML = `<div class="viewer__text">${esc(ins.text).replace(/\n/g, '<br>')}</div>`;
      } else if (key === 'pdf') {
        stage.innerHTML = `<iframe class="viewer__frame" src="${esc(ins.pdf)}"></iframe>
          <div class="viewer__pad viewer__pad--row">
            <a class="btn btn--primary btn--sm" href="${esc(ins.pdf)}" download>Скачать PDF</a>
            <a class="btn btn--ghost btn--sm" href="${esc(ins.pdf)}" target="_blank" rel="noopener">Открыть в новой вкладке</a>
          </div>`;
      }
    }

    $$('#viewer-modal-body .viewer__tab').forEach((b) => b.addEventListener('click', () => {
      $$('#viewer-modal-body .viewer__tab').forEach((x) => x.classList.toggle('active', x === b));
      showPane(b.dataset.key);
    }));

    if (tabs.length) showPane(tabs[0].key);
    else $('#viewer-stage').innerHTML = `<div class="viewer__pad"><p class="viewer__muted">Инструкция пока не добавлена.</p></div>`;

    openModal($('#viewer-modal'));
  }

  // ---------- Инструкции (категории + список) ----------
  let activeInstrCat = null;

  function renderInstructions() {
    const cats = DATA.instructionCategories || [];
    $('#instructions-empty').hidden = cats.length > 0;
    const chipsEl = $('#instr-chips');

    if (!cats.length) { chipsEl.innerHTML = ''; $('#instr-list').innerHTML = ''; return; }

    if (!activeInstrCat || !cats.some((c) => c.id === activeInstrCat)) activeInstrCat = cats[0].id;

    chipsEl.innerHTML = cats.map((c) =>
      `<button class="chip ${c.id === activeInstrCat ? 'chip--active' : ''}" data-cat="${c.id}" role="tab">
        ${esc(c.name)}<span class="chip__count">${(c.items || []).length}</span>
      </button>`).join('');

    $$('#instr-chips .chip').forEach((ch) => ch.addEventListener('click', () => {
      activeInstrCat = ch.dataset.cat;
      renderInstructions();
    }));

    renderInstrList(cats);
  }

  function renderInstrList(cats) {
    const cat = cats.find((c) => c.id === activeInstrCat);
    const listEl = $('#instr-list');
    const items = (cat && cat.items) || [];
    if (!items.length) {
      listEl.innerHTML = '<p class="empty-note">В этой категории пока нет инструкций.</p>';
      return;
    }
    listEl.innerHTML = items.map((it) => {
      const kinds = [];
      if (it.videoUrl) kinds.push('видео');
      if (it.text && it.text.trim()) kinds.push('текст');
      if (it.pdf) kinds.push('PDF');
      return `
      <button class="instr-row reveal" data-cat="${cat.id}" data-item="${it.id}">
        <span class="instr-row__icon">⌁</span>
        <span class="instr-row__body">
          <span class="instr-row__title">${esc(it.title)}</span>
          <span class="instr-row__meta">${kinds.join(' · ')}</span>
        </span>
        <span class="instr-row__chev">→</span>
      </button>`;
    }).join('');

    $$('#instr-list .instr-row').forEach((row) => row.addEventListener('click', () => {
      const c = cats.find((x) => x.id === row.dataset.cat);
      const it = c && c.items.find((x) => x.id === row.dataset.item);
      if (it) openViewer(it.title, it);
    }));
    initReveal();
  }

  // ---------- Заявка на оптовый прайс ----------
  function initLeadForm() {
    const form = $('#lead-form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const phone = $('#lead-phone').value.trim();
      const city = $('#lead-city').value.trim();
      const comment = $('#lead-comment').value.trim();
      const status = $('#lead-status');
      const btn = $('#lead-submit');
      if (phone.replace(/\D/g, '').length < 5) {
        status.textContent = 'Укажите корректный номер телефона.';
        status.className = 'wholesale__status error';
        return;
      }
      btn.disabled = true;
      status.textContent = 'Отправляем…';
      status.className = 'wholesale__status';
      try {
        const res = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, city, comment })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Не удалось отправить');
        form.reset();
        status.textContent = 'Готово! Менеджер свяжется с вами в ближайшее время.';
        status.className = 'wholesale__status success';
      } catch (err) {
        status.textContent = err.message;
        status.className = 'wholesale__status error';
      } finally {
        btn.disabled = false;
      }
    });
  }

  // ---------- Контакты ----------
  function renderContacts() {
    const c = DATA.contacts || {};
    $('#contacts-note').textContent = c.note || '';
    const items = [];
    if (c.address) items.push({ icon: '⌖', label: 'Адрес', value: esc(c.address) });
    if (c.phone) items.push({ icon: '✆', label: 'Телефон', value: `<a href="tel:${esc(c.phone.replace(/[^+\d]/g, ''))}">${esc(c.phone)}</a>` });
    if (c.email) items.push({ icon: '✉', label: 'E-mail', value: `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` });
    if (c.telegram) items.push({ icon: '➤', label: 'Telegram', value: `<a href="${esc(normalizeLink(c.telegram, 'https://t.me/'))}" target="_blank" rel="noopener">${esc(c.telegram)}</a>` });
    if (c.whatsapp) items.push({ icon: '☎', label: 'WhatsApp', value: `<a href="${esc(normalizeLink(c.whatsapp, 'https://wa.me/'))}" target="_blank" rel="noopener">${esc(c.whatsapp)}</a>` });
    if (c.hours) items.push({ icon: '◷', label: 'Часы работы', value: esc(c.hours) });

    $('#contacts-grid').innerHTML = items.map((it) => `
      <div class="contact-card reveal">
        <div class="contact-card__icon">${it.icon}</div>
        <div>
          <div class="contact-card__label">${it.label}</div>
          <div class="contact-card__value">${it.value}</div>
        </div>
      </div>`).join('');
  }

  // ---------- Модалки ----------
  function openModal(modal) {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeModal(modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    const body = modal.querySelector('.modal__body');
    if (modal.id === 'viewer-modal' && body) body.innerHTML = '';
    if (modal.id === 'product-modal' && body) body.innerHTML = '';
  }
  $$('.modal').forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target.matches('[data-close]') || e.target.closest('[data-close]')) closeModal(modal);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') $$('.modal.open').forEach(closeModal);
  });

  // ---------- Навигация ----------
  const nav = $('#nav');
  window.addEventListener('scroll', () => {
    nav.classList.toggle('nav--scrolled', window.scrollY > 30);
  }, { passive: true });

  const burger = $('#burger');
  const navLinks = $('#nav-links');
  burger.addEventListener('click', () => {
    burger.classList.toggle('open');
    navLinks.classList.toggle('open');
  });
  $$('#nav-links a').forEach((a) => a.addEventListener('click', () => {
    burger.classList.remove('open');
    navLinks.classList.remove('open');
  }));

  // Перестроить слайдер при смене десктоп/мобайл
  let bpTimer;
  window.addEventListener('resize', () => {
    clearTimeout(bpTimer);
    bpTimer = setTimeout(() => {
      if (!DATA) return;
      const wasMobile = slider.variant === 'mobile';
      const isMobile = window.matchMedia('(max-width: 680px)').matches;
      if (wasMobile !== isMobile) renderBanners();
    }, 250);
  });

  // ---------- Reveal ----------
  let observer;
  function initReveal() {
    if (!observer) {
      observer = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) { en.target.style.opacity = 1; en.target.style.transform = 'none'; observer.unobserve(en.target); }
        });
      }, { threshold: 0.12 });
    }
    $$('.reveal').forEach((el) => {
      if (el.dataset.revealed) return;
      if (el.closest('.card')) { el.dataset.revealed = '1'; return; }
      el.dataset.revealed = '1';
      el.style.opacity = 0;
      el.style.transform = 'translateY(26px)';
      el.style.transition = 'opacity .6s ease, transform .6s ease';
      observer.observe(el);
    });
  }

  $('#year').textContent = new Date().getFullYear();
  initLeadForm();
  loadData();
})();
