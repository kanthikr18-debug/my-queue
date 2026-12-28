'use strict';
const STATUS = { waiting: 'รอคิว', doing: 'กำลังทำ', done: 'เสร็จแล้ว' };
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const thDate = (s, opt) => s ? parseDate(s).toLocaleDateString('th-TH', opt || { day: 'numeric', month: 'short', year: '2-digit' }) : '-';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mix(hex, target, ratio) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const a = rgb(hex), b = rgb(target);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * ratio).toString(16).padStart(2, '0')).join('');
}
function applyTheme(color) {
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
    .reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0);
  let main = color, strong = color;
  while (lum(main) < .55) main = mix(main, '#ffffff', .15);
  while (1.05 / (lum(strong) + .05) < 5) strong = mix(strong, '#1d3f78', .12);
  const s = document.documentElement.style;
  s.setProperty('--main', main);
  s.setProperty('--soft', mix(main, '#ffffff', .65));
  s.setProperty('--strong', strong);
}

// สร้างตัวเชื่อมต่อฐานข้อมูล คืนค่า null ถ้ายังไม่ตั้งค่า
function connect(options) {
  const c = window.SHOP_CONFIG || {};
  const url = String(c.url || '').trim().replace(/\/(rest\/v1\/?)?$/, ''), key = String(c.key || '').trim();
  let secret = key.startsWith('sb_secret_');
  try { secret = secret || JSON.parse(atob(key.split('.')[1])).role === 'service_role'; } catch (_) {}
  if (secret) return fatal('คีย์ใน config.js เป็นคีย์ลับ ห้ามใช้บนเว็บ ให้เปลี่ยนเป็น Publishable key และยกเลิกคีย์ลับนั้นใน Supabase ทันที');
  if (!/^https?:\/\//.test(url) || !key) return fatal('ยังไม่ได้ตั้งค่าฐานข้อมูล เปิดไฟล์ config.js แล้วใส่ Project URL กับ Publishable key');
  return window.supabase.createClient(url, key, options);
}
function fatal(message) {
  $('fatal').textContent = message; $('fatal').hidden = false; return null;
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
