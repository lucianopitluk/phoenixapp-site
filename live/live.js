// The live repair page (2026-12-22). Reads the code after the # in the address, asks the live-car
// function for that one car and draws it. Then it listens: when the mechanic changes something, the
// database sends "changed" on the channel live:<code> and the page asks again. It also asks every
// minute and when the page comes back to the front, in case a signal was missed.
// Everything from the server is put on the page as text, never as HTML.
(() => {
  'use strict';
  const C = window.PHOENIX_LIVE || {};
  const code = decodeURIComponent((location.hash || '').replace(/^#/, '')).trim();
  const app = document.getElementById('app');

  // ---- words ---------------------------------------------------------------------------------
  const T = {
    en: {
      opening: 'Opening your repair', live: 'Live', updated: 'Updated {when}', justNow: 'just now',
      partsDone: '{done} of {total} parts done', ready: 'Your car is ready', readySub: 'Every part is done. You can pick it up.',
      working: 'Work in progress', waiting: 'The shop is checking your car', waitingSub: 'Updates show up here as soon as the work starts.',
      work: 'The work', photos: 'Photos of the car', checkin: 'When it arrived', completed: 'When it was finished',
      before: 'Before', after: 'After',
      notFound: 'This link is not active', notFoundSub: 'Ask the shop to send you a new one.',
      ended: 'This repair is finished', endedSub: 'Thank you for choosing {shop}.', endedSubNoShop: 'Thank you for your visit.',
      offline: 'No connection. This is the last update.', made: 'Powered by Phoenix', close: 'Close', yourShop: 'Your repair shop',
      status: { needs_repair: 'Needs Repair', pending: 'Pending', in_progress: 'In Progress', completed: 'Completed' },
      systems: { engine: 'Engine', suspension: 'Suspension & Steering', brakes: 'Brakes & Wheels', cooling: 'Cooling & A/C', exhaust: 'Exhaust & Emissions' },
      pieces: { front_left: 'Front Left', front_right: 'Front Right', rear_left: 'Rear Left', rear_right: 'Rear Right', left: 'Left', right: 'Right', front: 'Front', rear: 'Rear', cylinder_1: 'Cylinder 1', cylinder_2: 'Cylinder 2', cylinder_3: 'Cylinder 3', cylinder_4: 'Cylinder 4', upper: 'Upper', lower: 'Lower', heater: 'Heater', upstream: 'Upstream', downstream: 'Downstream', flex_pipe: 'Flex Pipe', exhaust_pipe: 'Exhaust Pipe' },
    },
    es: {
      opening: 'Abriendo tu reparación', live: 'En vivo', updated: 'Actualizado {when}', justNow: 'ahora mismo',
      partsDone: '{done} de {total} piezas listas', ready: 'Tu auto está listo', readySub: 'Todas las piezas están terminadas. Ya puedes retirarlo.',
      working: 'Trabajo en curso', waiting: 'El taller está revisando tu auto', waitingSub: 'Las novedades aparecen aquí apenas empiece el trabajo.',
      work: 'El trabajo', photos: 'Fotos del auto', checkin: 'Al llegar', completed: 'Al terminar',
      before: 'Antes', after: 'Después',
      notFound: 'Este enlace no está activo', notFoundSub: 'Pídele al taller que te envíe uno nuevo.',
      ended: 'Esta reparación terminó', endedSub: 'Gracias por elegir {shop}.', endedSubNoShop: 'Gracias por tu visita.',
      offline: 'Sin conexión. Esta es la última actualización.', made: 'Hecho con Phoenix', close: 'Cerrar', yourShop: 'Tu taller',
      status: { needs_repair: 'Necesita reparación', pending: 'Pendiente', in_progress: 'En progreso', completed: 'Completado' },
      systems: { engine: 'Motor', suspension: 'Suspensión y dirección', brakes: 'Frenos y ruedas', cooling: 'Refrigeración y A/C', exhaust: 'Escape y emisiones' },
      pieces: { front_left: 'Delantera izq.', front_right: 'Delantera der.', rear_left: 'Trasera izq.', rear_right: 'Trasera der.', left: 'Lado izquierdo', right: 'Lado derecho', front: 'Delantero', rear: 'Trasero', cylinder_1: 'Cilindro 1', cylinder_2: 'Cilindro 2', cylinder_3: 'Cilindro 3', cylinder_4: 'Cilindro 4', upper: 'Superior', lower: 'Inferior', heater: 'Calefacción', upstream: 'Antes del catalizador', downstream: 'Después del catalizador', flex_pipe: 'Tubo flexible', exhaust_pipe: 'Tubo de escape' },
    },
    zh: {
      opening: '正在打开维修进度', live: '实时', updated: '更新于{when}', justNow: '刚刚',
      partsDone: '已完成 {done}/{total} 个部件', ready: '您的车已修好', readySub: '所有部件均已完成，可以来取车了。',
      working: '正在维修', waiting: '维修店正在检查您的车', waitingSub: '开始维修后，进度会显示在这里。',
      work: '维修项目', photos: '车辆照片', checkin: '到店时', completed: '完工时',
      before: '维修前', after: '维修后',
      notFound: '此链接已失效', notFoundSub: '请让维修店重新发送一个链接。',
      ended: '本次维修已结束', endedSub: '感谢您选择{shop}。', endedSubNoShop: '感谢您的光临。',
      offline: '无网络连接，显示的是最近一次更新。', made: '由 Phoenix 提供支持', close: '关闭', yourShop: '您的维修店',
      status: { needs_repair: '需要维修', pending: '待处理', in_progress: '进行中', completed: '已完成' },
      systems: { engine: '发动机', suspension: '悬挂与转向', brakes: '刹车与车轮', cooling: '冷却与空调', exhaust: '排气与排放' },
      pieces: { front_left: '左前', front_right: '右前', rear_left: '左后', rear_right: '右后', left: '左侧', right: '右侧', front: '前', rear: '后', cylinder_1: '1号气缸', cylinder_2: '2号气缸', cylinder_3: '3号气缸', cylinder_4: '4号气缸', upper: '上部', lower: '下部', heater: '暖风', upstream: '上游', downstream: '下游', flex_pipe: '柔性管', exhaust_pipe: '排气管' },
    },
  };
  const LOCALE = { en: 'en-US', es: 'es', zh: 'zh-CN' };
  let lang = T[(navigator.language || 'en').slice(0, 2)] ? (navigator.language || 'en').slice(0, 2) : 'en';
  const t = (k, v = {}) => String(T[lang][k] ?? T.en[k]).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
  const setLang = (l) => { if (T[l]) { lang = l; document.documentElement.lang = l; } };

  const COLOR = { needs_repair: 'var(--red)', pending: 'var(--yellow)', in_progress: 'var(--blue)', completed: 'var(--green)' };
  const TINT = { needs_repair: 'rgba(255,106,106,0.14)', pending: 'rgba(255,183,61,0.14)', in_progress: 'rgba(125,176,255,0.14)', completed: 'rgba(70,224,127,0.14)' };
  const ORDER = ['needs_repair', 'pending', 'in_progress', 'completed'];
  const SYSTEMS = ['engine', 'suspension', 'brakes', 'cooling', 'exhaust'];
  const BODIES = ['sedan', 'suv', 'hatch', 'pickup', 'van', 'moto'];

  // ---- small helpers -------------------------------------------------------------------------
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const ICON = {
    x: 'M18 6 6 18M6 6l12 12', prev: 'M15 18l-6-6 6-6', next: 'M9 18l6-6-6-6',
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(ns, 'path'); p.setAttribute('d', ICON[name]); s.appendChild(p);
    return s;
  }
  function when(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const mins = Math.round((Date.now() - d.getTime()) / 60000);
    if (mins < 1) return t('justNow');
    if (mins < 60) return new Intl.RelativeTimeFormat(LOCALE[lang], { numeric: 'auto' }).format(-mins, 'minute');
    const today = new Date().toDateString() === d.toDateString();
    return new Intl.DateTimeFormat(LOCALE[lang], today ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d);
  }
  // "Brake Pads, front left" as the app shows it in this language: "Brake Pads, Delantera izq."
  function partName(name) {
    const i = name.lastIndexOf(', ');
    if (i < 0) return name;
    const key = name.slice(i + 2).trim().replace(/ /g, '_');
    const label = T[lang].pieces[key] || T.en.pieces[key];
    if (!label) return name;
    return key === 'flex_pipe' || key === 'exhaust_pipe' ? label : name.slice(0, i) + ', ' + label;
  }
  const systemName = (k) => T[lang].systems[k] || T.en.systems[k] || k.charAt(0).toUpperCase() + k.slice(1);

  // ---- the screens that are not the car -------------------------------------------------------
  function center(title, sub, waiting) {
    app.className = 'center' + (waiting ? ' wait' : '');
    app.replaceChildren(Object.assign(el('img'), { src: '../img/bird.png', alt: '' }), el('b', '', title), sub ? el('span', '', sub) : '');
  }
  document.getElementById('opening').textContent = t('opening');

  // ---- photos: one address per photo is kept until it is old, so pictures do not reload ---------
  const photoCache = new Map();
  let photoSeconds = 3600;
  function photoUrl(p) {
    const had = photoCache.get(p.id);
    if (had && Date.now() - had.at < (photoSeconds * 1000) * 0.66) return had.url;
    photoCache.set(p.id, { url: p.url, at: Date.now() });
    return p.url;
  }
  let viewer = null;
  function openPhotos(list, start) {
    closePhotos();
    let i = start;
    const box = el('div', 'view');
    box.setAttribute('role', 'dialog');
    const img = el('img');
    const show = () => { img.src = list[i]; };
    const btn = (cls, name, fn) => { const b = el('button', cls); b.setAttribute('aria-label', name === 'x' ? t('close') : name); b.appendChild(icon(name)); b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; };
    box.append(img, btn('x', 'x', closePhotos));
    if (list.length > 1) box.append(btn('prev', 'prev', () => { i = (i + list.length - 1) % list.length; show(); }), btn('next', 'next', () => { i = (i + 1) % list.length; show(); }));
    box.onclick = closePhotos;
    show();
    document.body.appendChild(box);
    viewer = box;
  }
  function closePhotos() { if (viewer) { viewer.remove(); viewer = null; } }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePhotos(); });
  function photoSet(label, photos) {
    const wrap = el('div');
    wrap.appendChild(el('small', '', label));
    const set = el('div', 'set');
    const urls = photos.map(photoUrl);
    urls.forEach((u, i) => {
      const b = el('button', 'thumb');
      b.setAttribute('aria-label', label);
      const img = el('img');
      img.alt = '';
      // a photo this browser cannot draw (an iPhone HEIC photo in Chrome) is left out, never an
      // empty square; the label goes too once its last photo is gone
      img.onerror = () => {
        b.remove();
        if (set.children.length) return;
        const pics = wrap.parentElement;
        wrap.remove();
        if (!pics || pics.children.length) return;
        const box = pics.parentElement;
        pics.remove();
        // the car's own photos window, left with only its title
        if (box && box.classList.contains('glass') && box.children.length === 1) box.remove();
      };
      img.src = u;
      b.appendChild(img);
      b.onclick = () => openPhotos(urls, i);
      set.appendChild(b);
    });
    wrap.appendChild(set);
    return wrap;
  }

  // ---- the car -------------------------------------------------------------------------------
  let data = null;
  let shown = new Map(); // part -> status, to light up what just changed
  let firstDraw = true;
  let connected = false;
  let offline = false;
  let pill = null;
  let heroImg = null; // kept from one drawing to the next, so the car never blinks
  let times = []; // the "5 minutes ago" lines, brought up to date where they are

  function drawPill() {
    if (!pill) return;
    const on = connected && !offline;
    pill.className = 'pill' + (on ? ' live' : '');
    pill.replaceChildren(el('i'), on ? t('live') : t('updated', { when: data && data.at ? when(data.at) : '' }));
  }

  function draw() {
    const d = data;
    setLang(d.lang);
    const shopName = d.shop.name || t('yourShop');
    const title = [d.car.year, d.car.make, d.car.model].filter(Boolean).join(' ');
    document.title = title + ' · ' + shopName;

    const page = el('div', 'page');
    // the car in the garage, with the shop's name and the live light over it
    const hero = el('div', 'hero');
    const src = 'cars/' + (BODIES.includes(d.car.body) ? d.car.body : 'sedan') + '.jpg';
    if (!heroImg || heroImg.dataset.src !== src) {
      heroImg = el('img');
      heroImg.alt = '';
      heroImg.dataset.src = src;
      const img = heroImg;
      img.onload = () => img.classList.add('on');
      img.src = src;
      if (img.complete) img.classList.add('on');
    }
    const pic = heroImg;
    times = [];
    const top = el('div', 'top');
    pill = el('span', 'pill');
    top.append(el('div', 'shop', shopName), pill);
    hero.appendChild(pic);
    page.append(top, hero);

    // the car's name, where the work stands, the bar
    const head = el('div', 'head');
    head.appendChild(el('h1', 'car', title));
    const parts = d.parts;
    const done = parts.filter((p) => p.status === 'completed').length;
    if (!parts.length) {
      head.appendChild(el('div', 'state', t('waiting')));
      head.appendChild(el('div', 'sub', t('waitingSub')));
    } else if (done === parts.length) {
      head.appendChild(el('div', 'state ready', t('ready')));
      head.appendChild(el('div', 'sub', t('readySub')));
    } else {
      head.appendChild(el('div', 'state', t('working')));
      head.appendChild(el('div', 'sub', t('partsDone', { done, total: parts.length })));
    }
    if (parts.length) {
      const bar = el('div', 'bar');
      const counts = el('div', 'counts');
      for (const s of ORDER.slice().reverse()) {
        const n = parts.filter((p) => p.status === s).length;
        if (!n) continue;
        const seg = el('span');
        seg.style.flexGrow = String(n);
        seg.style.background = COLOR[s];
        bar.appendChild(seg);
      }
      for (const s of ORDER) {
        const n = parts.filter((p) => p.status === s).length;
        if (!n) continue;
        const c = el('span');
        const dot = el('b');
        dot.style.background = COLOR[s];
        c.append(dot, n + ' ' + T[lang].status[s]);
        counts.appendChild(c);
      }
      head.append(bar, counts);
    }
    page.appendChild(head);
    if (offline) page.appendChild(el('div', 'note', t('offline')));

    // the work, system by system
    if (parts.length) {
      const work = el('section', 'glass');
      work.appendChild(el('h2', '', t('work')));
      const systems = [...new Set(parts.map((p) => p.system))].sort((a, b) => {
        const ia = SYSTEMS.indexOf(a), ib = SYSTEMS.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
      });
      const now = new Map();
      for (const sys of systems) {
        work.appendChild(el('div', 'sys', systemName(sys)));
        for (const p of parts.filter((x) => x.system === sys)) {
          const key = sys + '|' + p.name;
          now.set(key, p.status);
          const row = el('div', 'part');
          if (!firstDraw && shown.get(key) !== p.status) row.classList.add('flash');
          const line = el('div', 'row');
          const name = el('div', 'name', partName(p.name));
          const at = el('span', 'when', when(p.at));
          times.push([at, p.at]);
          name.appendChild(at);
          const chip = el('span', 'chip', T[lang].status[p.status] || p.status);
          chip.style.color = COLOR[p.status];
          chip.style.background = TINT[p.status];
          line.append(name, chip);
          row.appendChild(line);
          // the mechanic's note on this part
          if (p.note) row.appendChild(el('p', 'note-text', p.note));
          if (p.before.length || p.after.length) {
            const pics = el('div', 'pics');
            if (p.before.length) pics.appendChild(photoSet(t('before'), p.before));
            if (p.after.length) pics.appendChild(photoSet(t('after'), p.after));
            row.appendChild(pics);
          }
          work.appendChild(row);
        }
      }
      shown = now;
      page.appendChild(work);
    } else {
      shown = new Map();
    }

    // the car's own photos
    if (d.photos.checkin.length || d.photos.completed.length) {
      const box = el('section', 'glass');
      box.appendChild(el('h2', '', t('photos')));
      const pics = el('div', 'pics');
      pics.style.margin = '6px 0 10px';
      if (d.photos.checkin.length) pics.appendChild(photoSet(t('checkin'), d.photos.checkin));
      if (d.photos.completed.length) pics.appendChild(photoSet(t('completed'), d.photos.completed));
      box.appendChild(pics);
      page.appendChild(box);
    }

    // made with Phoenix
    const made = el('a', 'made');
    made.href = 'https://phoenixapp.co';
    made.append(Object.assign(el('img'), { src: '../img/bird.png', alt: '' }), t('made'));
    page.appendChild(made);


    app.className = '';
    app.replaceChildren(page);
    firstDraw = false;
    drawPill();
  }

  // ---- asking the server ---------------------------------------------------------------------
  let busy = false;
  let again = false;
  let gone = false;
  async function load() {
    if (gone) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const r = await fetch(String(C.url).replace(/\/$/, '') + '/functions/v1/live-car', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', apikey: C.key || '', Authorization: 'Bearer ' + (C.key || '') },
        body: JSON.stringify({ code }),
      });
      if (r.status === 404) { gone = true; return center(t('notFound'), t('notFoundSub')); }
      const body = await r.json().catch(() => null);
      if (r.status === 410) {
        gone = true;
        if (body) setLang(body.lang);
        const shop = body && body.shop && body.shop.name;
        return center(t('ended'), shop ? t('endedSub', { shop }) : t('endedSubNoShop'));
      }
      if (!r.ok || !body || !body.car) throw new Error('answer ' + r.status);
      photoSeconds = Number(body.photoSeconds) || 3600;
      data = body;
      offline = false;
      draw();
    } catch (err) {
      offline = true;
      if (data) draw();
      else setTimeout(load, 5000);
    } finally {
      busy = false;
      if (again) { again = false; load(); }
    }
  }
  let soonTimer = 0;
  const soon = () => { clearTimeout(soonTimer); soonTimer = setTimeout(load, 350); };

  // the live signal from the database
  function listen() {
    if (!window.supabase || !C.url || !C.key) return;
    try {
      const sb = window.supabase.createClient(C.url, C.key, { auth: { persistSession: false, autoRefreshToken: false } });
      sb.channel('live:' + code)
        .on('broadcast', { event: 'changed' }, soon)
        .subscribe((s) => {
          const was = connected;
          connected = s === 'SUBSCRIBED';
          drawPill();
          if (connected && !was && data) soon(); // back after a break: catch up on what was missed
        });
    } catch (err) {
      connected = false;
    }
  }

  if (!/^[A-Za-z0-9_-]{16,64}$/.test(code)) {
    center(t('notFound'), t('notFoundSub'));
    return;
  }
  load();
  window.addEventListener('load', listen);
  setInterval(() => { if (!document.hidden) load(); }, 60000);
  setInterval(() => {
    if (!data || document.hidden) return;
    times.forEach(([node, iso]) => { node.textContent = when(iso); });
    drawPill();
  }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  window.addEventListener('hashchange', () => location.reload());
})();
