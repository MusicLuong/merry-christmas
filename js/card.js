/* =====================================================================
   PHONG BÌ VÀ TẤM THIỆP
   Mỗi cảnh là một giá trị của <body data-step="...">. JavaScript chỉ đổi
   tên cảnh, còn mọi chuyển động đều viết trong css/style.css:

     tree    cây thông đang mọc
     ready   phong bì nằm dưới gốc cây, chờ người xem chạm vào
     center  cây thông mờ dần, phong bì bay lên giữa màn hình
     untie   nơ tuột ra
     flap    nắp phong bì mở lên
     rise    thiệp trượt ra khỏi phong bì
     open    thiệp phóng to và lật mở
   ===================================================================== */
const $ = id => document.getElementById(id);
const step = () => document.body.dataset.step;
const setStep = name => { document.body.dataset.step = name; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // máy đang bật "giảm chuyển động"

let timers = [];
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function after(ms, action) { timers.push(setTimeout(action, calm ? 0 : ms)); }

function openCard() {
  if (step() !== 'ready') return;
  playSong();                             // phải gọi ngay trong cú chạm, nếu không điện thoại chặn tiếng
  setSide('right');                       // bìa nằm giữa màn hình trước đã
  // Thu thiệp vừa lòng phong bì, dù màn hình to hay nhỏ
  const fit = $('envelope').offsetHeight * 0.88 / $('card').offsetHeight;
  $('stage').style.setProperty('--fit', fit.toFixed(3));
  setStep('center');
  after(1000, () => setStep('untie'));
  after(1650, () => setStep('flap'));
  after(2350, () => setStep('rise'));
  after(3650, () => { setStep('open'); burst(); $('page').focus({ preventScroll: true }); });
  after(4500, () => setSide('left'));     // bìa bắt đầu lật thì đưa trang trái vào giữa
}
function closeCard() {
  if (step() !== 'open') return;
  clearTimers(); setStep('ready'); $('openButton').focus({ preventScroll: true });
}
$('openButton').addEventListener('click', openCard);
$('close').addEventListener('click', closeCard);

/* ----- Điện thoại: xem từng trang, vuốt ngang hoặc bấm nút ----- */
function setSide(side) {
  document.body.dataset.side = side;
  $('turn').textContent = side === 'left' ? 'Trang sau' : 'Trang trước';
}
$('turn').addEventListener('click', () => setSide(document.body.dataset.side === 'left' ? 'right' : 'left'));

let startX = null, startY = 0;
$('card').addEventListener('touchstart', e => {
  startX = e.touches.length === 1 ? e.touches[0].clientX : null;       // hai ngón là phóng to, không phải lật trang
  startY = e.touches[0].clientY;
}, { passive: true });
$('card').addEventListener('touchend', e => {
  if (startX === null || (window.visualViewport && visualViewport.scale > 1.05)) return;
  const dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
  startX = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) setSide(dx < 0 ? 'right' : 'left');
});

/* ----- Bông tuyết bắn ra lúc thiệp mở ----- */
function burst() {
  if (calm) return;
  $('burst').innerHTML = Array.from({ length: 26 }, (_, i) => {
    const angle = i / 26 * Math.PI * 2 + Math.random() * 0.2, far = 130 + Math.random() * 190;
    return `<i style="--x:${(Math.cos(angle) * far).toFixed()}px;--y:${(Math.sin(angle) * far * 1.15).toFixed()}px;--s:${(5 + Math.random() * 9).toFixed()}px;--d:${(Math.random() * 0.2).toFixed(2)}s"></i>`;
  }).join('');
  after(2200, () => { $('burst').innerHTML = ''; });
}

/* ----- Giải mã ảnh sẵn trong lúc cây mọc, để mở thiệp không bị khựng ----- */
document.querySelectorAll('#card img').forEach(img => img.decode && img.decode().catch(() => {}));
