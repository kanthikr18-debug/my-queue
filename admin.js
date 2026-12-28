'use strict';
const OLD_KEY = 'queueApp.v1', CACHE_KEY = 'queueApp.v2.cache';
const COLORS = ['#bfe0f5', '#d9cff5', '#fdeca6', '#f8cfdc', '#c5ead8'];
const db = connect();
let shop = null, jobs = [], online = true, editing = null, filter = 'all', selected = today();
let month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} }
};
let toastTimer;
function toast(msg) {
  $('toast').textContent = msg; $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2500);
}
const check = result => { if (result.error) throw result.error; return result.data; };

// ทุกการแก้ไขผ่านฟังก์ชันนี้: บันทึกขึ้นฐานข้อมูลแล้วโหลดใหม่
let saving = false;
async function save(work, message) {
  if (saving) return false;
  if (!online) { toast('ออฟไลน์อยู่ ยังแก้ไขไม่ได้'); return false; }
  saving = true;
  try { await work(); }
  catch (e) { console.error(e); alert('บันทึกไม่สำเร็จ: ' + (e.message || 'ตรวจอินเทอร์เน็ตแล้วลองใหม่')); return false; }
  finally { saving = false; }
  await refresh(); if (message) toast(message); return true;
}
const updateShop = (patch, message) => save(async () => check(await db.from('shop').update(patch).eq('id', 1).select().single()), message);
const updateJob = async (id, patch) => check(await db.from('jobs').update(patch).eq('id', id).select().single());

async function refresh() {
  try {
    const [s, j] = await Promise.all([db.from('shop').select('*').eq('id', 1).single(), db.from('jobs').select('*').order('position').order('no')]);
    shop = check(s); jobs = check(j); online = true;
    store.set(CACHE_KEY, JSON.stringify({ shop, jobs }));
  } catch (e) {
    online = false;
    if (!shop) try { ({ shop, jobs } = JSON.parse(store.get(CACHE_KEY))); } catch (_) {}
  }
  $('offline').hidden = online;
  $('offline').textContent = 'เชื่อมต่อฐานข้อมูลไม่ได้ กำลังแสดงข้อมูลล่าสุดในเครื่อง (ดูได้อย่างเดียว)';
  if (shop) render();
}

// เรียงตามลำดับที่เจ้าของร้านจัด งานเสร็จอยู่ท้าย
const ordered = list => [...list].sort((a, b) => (a.status === 'done') - (b.status === 'done') || a.position - b.position || a.no - b.no);
const isLate = j => j.status !== 'done' && j.due && j.due < today();

function card(j, arrows) {
  const next = j.status === 'waiting' ? ['doing', '▶ เริ่มทำ'] : j.status === 'doing' ? ['done', '✓ เสร็จแล้ว'] : ['doing', '↺ ทำต่อ'];
  return `<article class="item ${j.urgent && j.status !== 'done' ? 'urgent' : ''}">
    <div class="item-head"><h3>${j.urgent ? '⚡ ' : ''}#${j.no} ${esc(j.name)}</h3><span class="badge ${j.status}">${STATUS[j.status]}</span></div>
    <small>${esc(j.type)} · ${esc(j.channel)} ${esc(j.contact)}</small>
    <small>เริ่ม ${thDate(j.start_date)} · ส่ง ${thDate(j.due)} ${isLate(j) ? '<span class="flag">เลยกำหนด</span>' : ''}</small>
    ${j.details ? `<p class="details">${esc(j.details)}</p>` : ''}${j.note ? `<p class="details note">📝 ${esc(j.note)}</p>` : ''}
    <small class="pct">ความคืบหน้า ${j.progress}%</small><div class="bar"><i style="width:${j.progress}%"></i></div>
    <div class="actions">
      ${arrows ? `<button class="small" data-move="-1" data-id="${esc(j.id)}" aria-label="เลื่อนขึ้น">▲</button><button class="small" data-move="1" data-id="${esc(j.id)}" aria-label="เลื่อนลง">▼</button>` : ''}
      <button data-edit="${esc(j.id)}">✏️ แก้ไข</button><button data-status="${next[0]}" data-id="${esc(j.id)}">${next[1]}</button>
    </div>
    <button class="visibility" data-visible="${esc(j.id)}">${j.visible ? '👀 แสดงบนหน้าร้าน (แตะเพื่อซ่อน)' : '🙈 ซ่อนจากหน้าร้าน (แตะเพื่อแสดง)'}</button>
  </article>`;
}
const fill = (el, list, empty, arrows) => { el.innerHTML = list.length ? list.map(j => card(j, arrows)).join('') : `<p class="empty">☁️<br>${empty}</p>`; };

function render() {
  applyTheme(shop.color);
  const t = today(), count = s => jobs.filter(j => j.status === s).length, open = jobs.filter(j => j.status !== 'done');
  $('shopName').textContent = shop.name;
  document.title = 'หลังร้าน · ' + shop.name;
  $('avatar').src = shop.avatar_url || 'icon-192.png';
  $('todayText').textContent = thDate(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('accepting').checked = shop.accepting;
  if (document.activeElement !== $('nextDate')) $('nextDate').value = shop.next_date || '';
  $('stats').innerHTML = [['คิวทั้งหมด', jobs.length, 'all'], ['รอคิว', count('waiting'), 'waiting'], ['กำลังทำ', count('doing'), 'doing'],
    ['เสร็จแล้ว', count('done'), 'done'], ['⚡ ด่วนค้างอยู่', open.filter(j => j.urgent).length, 'urgent'], ['เลยกำหนด', jobs.filter(isLate).length, 'late']]
    .map(([label, n, f]) => `<button class="stat" data-go="${f}">${label}<strong>${n}</strong></button>`).join('');
  const avg = jobs.length ? Math.round(jobs.reduce((s, j) => s + j.progress, 0) / jobs.length) : 0;
  $('ring').style.setProperty('--p', avg); $('ringText').textContent = avg + '%';
  $('progressText').textContent = jobs.length ? `เสร็จแล้ว ${count('done')} จาก ${jobs.length} คิว` : 'กด ＋ เพื่อเพิ่มคิวแรก';
  fill($('upcoming'), [...open].sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 5), 'ยังไม่มีงานค้าง');

  const q = $('search').value.trim().toLowerCase();
  const match = j => filter === 'all' || (filter === 'urgent' ? j.urgent && j.status !== 'done' : filter === 'late' ? isLate(j) : j.status === filter);
  const found = jobs.filter(j => match(j) && [j.name, j.alias, j.type, j.channel, j.contact, j.details, j.note, '#' + j.no].join(' ').toLowerCase().includes(q));
  fill($('queueList'), ordered(found), jobs.length ? 'ไม่พบคิวที่ค้นหา' : 'ยังไม่มีคิว กด ＋ เพื่อเพิ่ม', filter === 'all' && !q);
  [...$('filters').children].forEach(b => b.classList.toggle('on', b.dataset.f === filter));
  renderCalendar();

  $('types').innerHTML = [...new Set(jobs.map(j => j.type))].map(v => `<option value="${esc(v)}">`).join('');
  const f = $('shopForm');
  if (!f.contains(document.activeElement)) for (const k of ['name', 'welcome', 'facebook', 'line', 'instagram']) f.elements[k].value = shop[k];
  $('color').value = shop.color;
  $('swatches').innerHTML = COLORS.map((c, i) => `<button type="button" data-color="${c}" style="background:${c}" class="${c === shop.color ? 'on' : ''}" aria-label="ธีม${['ฟ้า', 'ม่วงอ่อน', 'เหลืองอ่อน', 'ชมพู', 'มิ้นต์'][i]}"></button>`).join('');
  $('importLocal').hidden = !store.get(OLD_KEY);
}

function renderCalendar() {
  const y = month.getFullYear(), m = month.getMonth();
  $('monthLabel').textContent = month.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  let html = '<span></span>'.repeat(month.getDay());
  for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
    const s = iso(new Date(y, m, d));
    const dues = jobs.filter(j => j.due === s);
    html += `<button class="day ${s === today() ? 'today' : ''} ${s === selected ? 'sel' : ''}" data-day="${s}" aria-label="${thDate(s)}">${d}<span class="dots">${jobs.some(j => j.start_date === s) ? '<i class="dot start"></i>' : ''}${dues.length ? '<i class="dot due"></i>' : ''}${dues.some(j => j.urgent && j.status !== 'done') ? '<i class="dot urgent"></i>' : ''}</span></button>`;
  }
  $('calGrid').innerHTML = html;
  $('dayLabel').textContent = 'งานวันที่ ' + thDate(selected, { day: 'numeric', month: 'long' });
  fill($('dayList'), ordered(jobs.filter(j => {
    const a = j.start_date || j.due, b = j.due || j.start_date;
    return a && a <= selected && selected <= b;
  })), 'วันนี้ยังว่างอยู่');
}

// ---------- ฟอร์มคิว ----------
const form = $('form'), dialog = $('dialog');
function openForm(id) {
  editing = jobs.find(j => j.id === id) || null;
  form.reset(); $('formError').textContent = '';
  const j = editing || { channel: 'LINE', status: 'waiting', progress: 0, visible: true, urgent: false, start_date: $('view-calendar').hidden ? today() : selected };
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') el.checked = !!j[el.name]; else if (j[el.name] != null) el.value = j[el.name];
  }
  $('progOut').textContent = form.elements.progress.value + '%';
  $('formTitle').textContent = editing ? `แก้ไขคิว #${editing.no}` : 'เพิ่มคิวใหม่';
  $('deleteBtn').hidden = !editing;
  dialog.showModal(); dialog.scrollTop = 0;
}
form.addEventListener('submit', async e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(form));
  for (const k of ['name', 'type', 'alias']) v[k] = v[k].trim();
  if (!v.name || !v.type) return $('formError').textContent = 'กรุณาใส่ชื่อลูกค้าและประเภทงาน';
  if (v.start_date && v.due && v.due < v.start_date) return $('formError').textContent = 'กำหนดส่งต้องไม่ก่อนวันเริ่มงาน';
  v.start_date = v.start_date || null; v.due = v.due || null;
  v.visible = form.elements.visible.checked; v.urgent = form.elements.urgent.checked;
  v.progress = v.status === 'done' ? 100 : Number(v.progress);
  $('saveBtn').disabled = true;
  const ok = await save(async () => editing ? updateJob(editing.id, v) : check(await db.from('jobs').insert(v)), 'บันทึกแล้ว ✨');
  $('saveBtn').disabled = false;
  if (ok) dialog.close();
});
form.elements.status.addEventListener('change', e => {
  const p = form.elements.progress;
  if (e.target.value === 'done') p.value = 100;
  else if (e.target.value === 'waiting' || p.value === '100') p.value = 0;
  $('progOut').textContent = p.value + '%';
});
form.elements.progress.addEventListener('input', e => {
  const v = Number(e.target.value), s = form.elements.status;
  $('progOut').textContent = v + '%';
  if (v === 100) s.value = 'done'; else if (v > 0) s.value = 'doing'; else if (s.value === 'done') s.value = 'waiting';
});

// ---------- รูปภาพ ----------
function shrink(source, max, square) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(source), img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const sw = square ? side : img.width, sh = square ? side : img.height;
      const k = Math.min(1, max / Math.max(sw, sh)), c = document.createElement('canvas');
      c.width = Math.round(sw * k); c.height = Math.round(sh * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? resolve(b) : reject(new Error('แปลงภาพไม่ได้')), 'image/jpeg', .82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('เปิดภาพนี้ไม่ได้ กรุณาใช้ JPG หรือ PNG')); };
    img.src = url;
  });
}
async function upload(blob, kind) {
  const path = `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
  check(await db.storage.from('shop').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }));
  return db.storage.from('shop').getPublicUrl(path).data.publicUrl;
}
const removeImage = async url => {
  const name = String(url).split('/storage/v1/object/public/shop/')[1];
  if (name) await db.storage.from('shop').remove([name]);
};
function pickImage(input, kind, max, square) {
  input.onchange = async () => {
    const file = input.files[0]; input.value = ''; if (!file) return;
    const column = kind + '_url', old = shop[column];
    await save(async () => {
      const url = await upload(await shrink(file, max, square), kind);
      check(await db.from('shop').update({ [column]: url }).eq('id', 1).select().single());
      await removeImage(old);
    }, 'เปลี่ยนรูปแล้ว');
  };
}
pickImage($('coverFile'), 'cover', 1400, false);
pickImage($('avatarFile'), 'avatar', 500, true);

// ---------- สำรองและกู้คืน ----------
const asDataUrl = async url => {
  if (!url) return '';
  const r = await fetch(url); if (!r.ok) throw new Error('อ่านรูปภาพไม่ได้');
  const blob = await r.blob();
  return new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(blob); });
};
$('backupBtn').onclick = async () => {
  try {
    const { cover_url, avatar_url, seq, id, ...rest } = shop;
    const file = { version: 2, shop: { ...rest, cover: await asDataUrl(cover_url), avatar: await asDataUrl(avatar_url) }, jobs };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
    a.download = `queue-backup-${today()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    toast('สร้างไฟล์สำรองแล้ว ดูในโฟลเดอร์ดาวน์โหลด');
  } catch (e) { alert('สำรองไม่สำเร็จ: ' + e.message); }
};

// แปลงไฟล์สำรองทั้งเวอร์ชันเดิมและเวอร์ชันใหม่
function readBackup(raw) {
  if (!raw || !Array.isArray(raw.jobs)) throw new Error('bad file');
  const v1 = raw.version !== 2;
  const text = (v, n) => String(v ?? '').slice(0, n);
  const date = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  const list = v1 ? [...raw.jobs].sort((a, b) => (b.urgent === true) - (a.urgent === true) || String(a.due || '9999').localeCompare(String(b.due || '9999'))) : raw.jobs;
  const rows = list.map((j, i) => ({
    id: /^[\w-]{1,60}$/.test(j.id) ? j.id : 'r' + Date.now().toString(36) + i,
    no: Number(j.no) > 0 ? Math.floor(Number(j.no)) : i + 1,
    name: text(j.name, 80), type: text(j.type, 60), channel: text(j.channel, 30), contact: text(j.contact, 100),
    details: text(j.details, 2000), note: text(j.note, 2000), alias: text(j.alias, 40),
    visible: v1 ? true : j.visible === true,
    start_date: date(v1 ? j.start : j.start_date), due: date(j.due),
    status: Object.hasOwn(STATUS, j.status) ? j.status : 'waiting',
    progress: Math.min(100, Math.max(0, Math.round(Number(j.progress) || 0))), urgent: j.urgent === true,
    position: v1 || !Number.isFinite(j.position) ? i + 1 : j.position
  }));
  const s = v1 ? { name: raw.shop, color: raw.color, cover: raw.cover } : (raw.shop || {});
  const patch = {};
  if (s.name) patch.name = text(s.name, 40);
  if (/^#[0-9a-f]{6}$/i.test(s.color)) patch.color = s.color;
  if (!v1) {
    patch.welcome = text(s.welcome, 200);
    for (const k of ['facebook', 'line', 'instagram']) patch[k] = /^https:\/\//.test(s[k]) ? s[k] : '';
    patch.accepting = s.accepting !== false;
    patch.next_date = date(s.next_date);
  }
  const image = v => /^data:image\/(jpeg|png|webp);base64,/.test(v) ? v : '';
  return { rows, patch, cover: image(s.cover), avatar: image(s.avatar) };
}
async function restore(textContent) {
  let b;
  try { b = readBackup(JSON.parse(textContent)); }
  catch (_) { return alert('ไฟล์นี้ไม่ใช่ไฟล์สำรองที่ถูกต้อง ข้อมูลเดิมยังอยู่ครบ'); }
  if (!confirm(`กู้คืน ${b.rows.length} คิว โดยแทนที่ข้อมูลปัจจุบัน ${jobs.length} คิว ใช่ไหม`)) return;
  const old = [shop.cover_url, shop.avatar_url];
  await save(async () => {
    if (b.cover) b.patch.cover_url = await upload(await shrink(await (await fetch(b.cover)).blob(), 1400), 'cover');
    if (b.avatar) b.patch.avatar_url = await upload(await shrink(await (await fetch(b.avatar)).blob(), 500, true), 'avatar');
    check(await db.rpc('restore_data', { p_jobs: b.rows, p_shop: b.patch }));
    if (b.patch.cover_url) await removeImage(old[0]);
    if (b.patch.avatar_url) await removeImage(old[1]);
  }, 'กู้คืนข้อมูลแล้ว');
}
$('restoreFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(await f.text()); };
$('importLocal').onclick = () => restore(store.get(OLD_KEY));
$('clearBtn').onclick = () => {
  if (confirm('ลบคิวทั้งหมดถาวร ใช่ไหม (ควรสำรองข้อมูลก่อน)'))
    save(async () => check(await db.rpc('restore_data', { p_jobs: [], p_shop: {} })), 'ลบคิวทั้งหมดแล้ว');
};

// ---------- ปุ่มต่างๆ ----------
function show(view) {
  document.querySelectorAll('.view').forEach(s => s.hidden = s.id !== 'view-' + view);
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
  $('addBtn').hidden = view === 'settings';
  window.scrollTo(0, 0);
}
$('app').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !shop) return;
  const d = b.dataset;
  if (d.v) show(d.v);
  if (d.f) { filter = d.f; render(); }
  if (d.go) { filter = d.go; $('search').value = ''; render(); show('queue'); }
  if (d.edit) openForm(d.edit);
  if (d.day) { selected = d.day; renderCalendar(); }
  if (d.color) updateShop({ color: d.color }, 'เปลี่ยนสีแล้ว');
  if (d.move) save(async () => check(await db.rpc('move_job', { p_id: d.id, p_dir: Number(d.move) })));
  if (d.visible) {
    const j = jobs.find(x => x.id === d.visible);
    save(() => updateJob(j.id, { visible: !j.visible }), j.visible ? 'ซ่อนจากหน้าร้านแล้ว' : 'แสดงบนหน้าร้านแล้ว');
  }
  if (d.status) {
    const j = jobs.find(x => x.id === d.id);
    const progress = d.status === 'done' ? 100 : j.progress === 100 ? 50 : j.progress;
    save(() => updateJob(j.id, { status: d.status, progress }), 'เปลี่ยนเป็น ' + STATUS[d.status]);
  }
});
$('addBtn').onclick = () => online ? openForm() : toast('ออฟไลน์อยู่ ยังแก้ไขไม่ได้');
$('closeBtn').onclick = () => dialog.close();
$('deleteBtn').onclick = async () => {
  if (!confirm(`ลบคิว #${editing.no} ของ ${editing.name} ใช่ไหม`)) return;
  if (await save(async () => check(await db.from('jobs').delete().eq('id', editing.id)), 'ลบแล้ว')) dialog.close();
};
$('search').oninput = () => shop && render();
const moveMonth = n => { month = new Date(month.getFullYear(), month.getMonth() + n, 1); selected = iso(month); renderCalendar(); };
$('prevMonth').onclick = () => moveMonth(-1);
$('nextMonth').onclick = () => moveMonth(1);
$('accepting').onchange = e => updateShop({ accepting: e.target.checked }, e.target.checked ? 'เปิดรับคิวแล้ว' : 'ปิดรับคิวแล้ว');
$('nextDate').onchange = e => updateShop({ next_date: e.target.value || null }, 'บันทึกวันว่างแล้ว');
$('color').onchange = e => updateShop({ color: e.target.value }, 'เปลี่ยนสีแล้ว');
$('shopForm').onsubmit = e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target));
  for (const k in v) v[k] = v[k].trim();
  if (!v.name) return alert('กรุณาใส่ชื่อร้าน');
  if (['facebook', 'line', 'instagram'].some(k => v[k] && !v[k].startsWith('https://'))) return alert('ลิงก์ต้องขึ้นต้นด้วย https://');
  document.activeElement.blur();
  updateShop(v, 'บันทึกแล้ว');
};
$('resetImages').onclick = () => {
  const old = [shop.cover_url, shop.avatar_url];
  save(async () => {
    check(await db.from('shop').update({ cover_url: '', avatar_url: '' }).eq('id', 1).select().single());
    for (const url of old) await removeImage(url);
  }, 'ใช้ภาพเริ่มต้นแล้ว');
};
$('copyLink').onclick = () => {
  const link = new URL('./', location.href).href;
  navigator.clipboard.writeText(link).then(() => toast('คัดลอกลิงก์แล้ว'), () => prompt('คัดลอกลิงก์นี้', link));
};

// ---------- เข้าสู่ระบบ ----------
function showLogin(message) {
  shop = null; jobs = [];
  if (dialog.open) dialog.close();
  $('app').hidden = true; $('login').hidden = false; $('loginError').textContent = message || '';
}
async function enter() {
  const { data, error } = await db.rpc('is_owner');
  if (!error && data !== true) {
    await db.auth.signOut({ scope: 'local' });
    return showLogin('บัญชีนี้ไม่ใช่เจ้าของร้าน');
  }
  if (error && !store.get(CACHE_KEY)) return showLogin('เชื่อมต่อฐานข้อมูลไม่ได้ ตรวจอินเทอร์เน็ตและการตั้งค่า');
  $('login').hidden = true; $('app').hidden = false;
  await refresh();
}
$('login').onsubmit = async e => {
  e.preventDefault();
  $('loginError').textContent = 'กำลังเข้าสู่ระบบ…';
  const { error } = await db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)));
  if (error) return $('loginError').textContent = error.status === 400 ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' : 'เข้าสู่ระบบไม่ได้: ' + error.message;
  e.target.reset(); enter();
};
$('logout').onclick = async () => {
  await db.auth.signOut({ scope: 'local' });
  store.del(CACHE_KEY); showLogin(); show('home');
};
if (db) {
  db.auth.getSession().then(({ data }) => data.session ? enter() : showLogin());
  const reload = () => { if (!document.hidden && !$('app').hidden && !saving) refresh(); };
  document.addEventListener('visibilitychange', reload);
  window.addEventListener('online', reload);
  setInterval(reload, 30000);
}
