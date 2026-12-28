'use strict';
// หน้าร้าน: อ่านอย่างเดียวผ่านฟังก์ชัน get_storefront
const db = connect({ auth: { persistSession: false, autoRefreshToken: false, storageKey: 'store-public' } });
let data = null, filter = 'all', busy = false;

function renderList() {
  if (!data) return;
  const q = $('search').value.trim().toLowerCase();
  const rows = data.jobs.filter(j => (filter === 'all' || j.status === filter) && `${j.label} ${j.type}`.toLowerCase().includes(q));
  $('list').innerHTML = rows.length ? rows.map(j => `<article class="item">
    <div class="item-head"><h3>${esc(j.label)}</h3><span class="badge ${esc(j.status)}">${STATUS[j.status] || ''}</span></div>
    <small>${esc(j.type)} · กำหนดส่ง ${thDate(j.due)}</small>
    <small class="pct">ความคืบหน้า ${Number(j.progress)}%</small><div class="bar"><i style="width:${Number(j.progress)}%"></i></div>
  </article>`).join('') : `<p class="empty">☁️<br>${data.jobs.length ? 'ไม่พบคิวที่ค้นหา' : 'ยังไม่มีคิวที่แสดง'}</p>`;
}

function render() {
  const s = data.shop;
  applyTheme(s.color);
  document.title = $('shopName').textContent = s.name;
  $('welcome').textContent = s.welcome;
  for (const [id, url, fallback] of [['cover', s.cover_url, 'cover.svg'], ['avatar', s.avatar_url, 'icon-192.png']]) {
    const next = /^https?:\/\//.test(url) ? url : fallback;
    if ($(id).getAttribute('src') !== next) $(id).src = next;
  }
  $('openState').hidden = false;
  $('openState').textContent = s.accepting ? '🟢 เปิดรับคิว' : '🔴 ปิดรับคิวชั่วคราว';
  $('openState').classList.toggle('closed', !s.accepting);
  $('nextDate').textContent = s.next_date && s.next_date >= today() ? thDate(s.next_date) : 'สอบถามร้าน';
  $('waiting').textContent = data.waiting;
  $('ring').style.setProperty('--p', Number(data.progress));
  $('ringText').textContent = Number(data.progress) + '%';
  $('contacts').innerHTML = [['facebook', 'Facebook'], ['line', 'LINE'], ['instagram', 'Instagram']]
    .filter(([k]) => /^https:\/\//.test(s[k]))
    .map(([k, n]) => `<a class="btn ${k}" href="${esc(s[k])}" target="_blank" rel="noopener noreferrer">ติดต่อทาง ${n}</a>`).join('');
  $('content').hidden = false;
  renderList();
}

async function load() {
  if (!db || busy || document.hidden) return;
  busy = true;
  const { data: result, error } = await db.rpc('get_storefront');
  busy = false;
  if (error || !result?.shop) {
    $('updated').textContent = data ? 'เชื่อมต่อไม่ได้ กำลังแสดงข้อมูลล่าสุดที่โหลดไว้' : 'โหลดข้อมูลไม่ได้ ลองรีเฟรชอีกครั้งภายหลังนะคะ';
    return;
  }
  data = result; render();
  $('updated').textContent = `อัปเดตล่าสุด ${new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น. (รีเฟรชเองทุก 20 วินาที)`;
}

$('search').oninput = renderList;
$('filters').onclick = e => {
  if (!e.target.dataset.f) return;
  filter = e.target.dataset.f;
  [...$('filters').children].forEach(b => b.classList.toggle('on', b === e.target));
  renderList();
};
document.addEventListener('visibilitychange', load);
window.addEventListener('online', load);
setInterval(load, 20000);
load();
