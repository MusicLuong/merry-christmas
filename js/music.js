/* =====================================================================
   NHẠC NỀN: phát file trong thư mục music/, không hiện khung nào cả
   ===================================================================== */
const music = CONFIG.music ? new Audio(CONFIG.music) : null;
let musicOn = false;                      // người xem đang muốn nghe nhạc hay không

if (music) { music.loop = true; music.preload = 'auto'; music.volume = CONFIG.volume; }
else $('sound').hidden = true;
if (CONFIG.songLink) $('song').href = CONFIG.songLink;
else $('song').hidden = true;

function setMusic(on) {
  if (!music) return;
  musicOn = on;
  $('sound').classList.toggle('off', !on);
  $('sound').setAttribute('aria-label', on ? 'Tắt nhạc' : 'Bật nhạc');
  if (on) music.play().catch(() => { if (musicOn && music.paused) setMusic(false); });   // máy chặn tiếng: trả nút về trạng thái tắt
  else music.pause();
}
// card.js gọi hàm này ngay trong cú chạm mở phong bì, nhờ vậy điện thoại cho phép phát tiếng
function playSong() { if (!musicOn) setMusic(true); }

$('sound').addEventListener('click', () => setMusic(!musicOn));
$('song').addEventListener('click', () => setMusic(false));           // sang YouTube thì tắt nhạc nền
document.addEventListener('visibilitychange', () => {                 // khóa máy hay chuyển ứng dụng thì tạm dừng
  if (!music || !musicOn) return;
  if (document.hidden) music.pause(); else music.play().catch(() => setMusic(false));
});
