/* =====================================================================
   CÂY THÔNG 3D (dùng thư viện Three.js trong thư mục vendor)
   ===================================================================== */
/* =====================================================================
   MỤC LỤC
   1. Thông số chỉnh nhanh      6. Dây đèn xoắn ốc
   2. Khung cảnh, camera        7. Quả châu
   3. Shader dùng chung         8. Ngôi sao
   4. Nền trời, mặt đất, thân   9. Tuyết
   5. Cành và lá kim           10. Điều khiển, vòng lặp vẽ
   ===================================================================== */

// Máy không vẽ được 3D thì bỏ qua cây, đưa phong bì ra luôn để vẫn đọc được thiệp
function noTree(reason) { document.body.classList.add('no-tree'); setStep('ready'); throw new Error(reason); }
if (!window.THREE) noTree('Thiếu file vendor/three.min.js');

/* ---------- 1. THÔNG SỐ: thử đổi các số ở đây trước ---------- */
const SMALL = Math.min(innerWidth, innerHeight) < 600;   // điện thoại thì vẽ ít hơn
const BRANCHES     = SMALL ? 600 : 950;   // số cành
const NEEDLE_GAP   = SMALL ? 1.5 : 1;     // lá thưa hơn trên điện thoại...
const NEEDLE_WIDTH = SMALL ? 1.35 : 1;    // ...nhưng to bản hơn nên nhìn vẫn rậm
const BULBS        = 190;                 // số bóng trên dây đèn
const FAIRY_LIGHTS = 260;                 // đèn li ti trong tán lá
const BAUBLES      = 105;                 // số quả châu
const SNOWFLAKES   = 750;                 // số bông tuyết
const TURNS        = 6;                   // dây đèn quấn mấy vòng
const TREE_BOTTOM  = 0.62, TREE_TOP = 6.3;  // chân tán và ngọn cây
const GROW_START   = 1.1, GROW_TIME = 8.6;  // giây bắt đầu mọc, mọc trong bao lâu
const STAR_TIME    = GROW_START + GROW_TIME + 0.15;
const INTRO_END    = STAR_TIME + 1.9;
const SPIN_SPEED   = 0.12;                // tốc độ tự xoay (radian/giây)
const BAUBLE_COLORS = ['#c40d22', '#c40d22', '#c40d22', '#e39a1f', '#f1dfb0'];

/* ---------- 2. KHUNG CẢNH ---------- */
THREE.ColorManagement.enabled = false;    // giữ nguyên mã màu ta viết
const canvas = document.getElementById('scene');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { noTree('Trình duyệt chưa bật WebGL'); }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

const scene  = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const tree   = new THREE.Group();         // mọi thứ xoay cùng cây nằm trong nhóm này
scene.add(tree);

// "uniform" là biến gửi từ JavaScript sang GPU, giống nhau cho mọi điểm vẽ.
const uniforms = {
  uTime:  { value: 0 },   // đồng hồ (giây)
  uHead:  { value: 0 },   // đầu dây đèn đã leo tới đâu: 0 = gốc, 1 = ngọn
  uStar:  { value: 0 },   // ngôi sao đã hiện bao nhiêu
  uPixel: { value: 1 }    // đổi kích thước 3D sang pixel cho các chấm sáng
};

// Số ngẫu nhiên có "hạt giống": lần nào mở cây cũng giống nhau.
let seed = 20261224;
function rand(min = 0, max = 1) {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return min + ((t ^ (t >>> 14)) >>> 0) / 4294967296 * (max - min);
}
const clamp01 = x => Math.min(1, Math.max(0, x));
const TAU = Math.PI * 2;
const GOLDEN_ANGLE = 2.399963;            // góc vàng: rải đều quanh thân như lá thật
const heightAt = h => TREE_BOTTOM + (TREE_TOP - TREE_BOTTOM) * h;
const radiusAt = h => 0.2 + 2.1 * Math.pow(1 - clamp01(h), 0.88);   // bán kính tán ở độ cao h

// Dây đèn đi qua điểm (độ cao h, góc angle) vào lúc nào? Trả về 0..1.
function garlandProgress(h, angle) {
  const a = ((angle / TAU) % 1 + 1) % 1;
  return clamp01((Math.round(h * TURNS - a) + a) / TURNS);
}

// Nhịp leo của dây đèn: khởi đầu êm, lướt đều quanh tán, chậm lại khi tới ngọn.
// Bảng "pace" ghi: tới vị trí u thì đã dùng hết bao nhiêu phần thời gian.
const pace = [0], STEPS = 400;
for (let i = 0; i < STEPS; i++) {
  const u = (i + 0.5) / STEPS;
  pace.push(pace[i] + 0.35 + 0.5 * radiusAt(u) + 1.6 * Math.exp(-u * 16) + 1.5 * Math.exp((u - 1) * 13));
}
for (let i = 0, total = pace[STEPS]; i <= STEPS; i++) pace[i] /= total;
function timeAt(u) {
  const x = clamp01(u) * STEPS, i = Math.min(STEPS - 1, Math.floor(x));
  return GROW_START + GROW_TIME * (pace[i] + (pace[i + 1] - pace[i]) * (x - i));
}
function headAt(t) {
  const p = clamp01((t - GROW_START) / GROW_TIME);
  let low = 0, high = STEPS;
  while (high - low > 1) { const mid = (low + high) >> 1; if (pace[mid] <= p) low = mid; else high = mid; }
  return clamp01((low + (p - pace[low]) / (pace[high] - pace[low])) / STEPS);
}
const passTime = (h, angle) => timeAt(garlandProgress(h, angle));

/* ---------- 3. SHADER DÙNG CHUNG ---------- */
const f = n => Number(n).toFixed(4);      // GLSL cần số có dấu chấm thập phân
const COMMON = `
  uniform float uTime, uHead, uStar, uPixel;
  const float PI2 = 6.2831853;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), k = fract(p); k = k * k * (3.0 - 2.0 * k);
    return mix(mix(hash(i), hash(i + vec2(1,0)), k.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), k.x), k.y);
  }
  // Lò xo có giảm chấn: bắt đầu từ đứng yên, tăng tốc êm rồi lắng dần, không bị giật ở hai đầu.
  // k = độ tắt, w = độ nảy
  float spring(float x, float k, float w) { x = max(x, 0.0); return 1.0 - exp(-k * x) * (cos(w * x) + k / w * sin(w * x)); }
  float treeRadius(float h) { return 0.2 + 2.1 * pow(1.0 - clamp(h, 0.0, 1.0), 0.88); }
  // Ánh vàng mà dây đèn hắt lên một điểm ở gần nó
  float garlandGlow(vec3 p) {
    float span = ${f(TREE_TOP - TREE_BOTTOM)};
    float h = (p.y - ${f(TREE_BOTTOM)}) / span;
    float a = fract(atan(p.z, p.x) / PI2);
    float u = (floor(h * ${f(TURNS)} - a + 0.5) + a) / ${f(TURNS)};
    float dy = (h - u) * span, dr = treeRadius(u) - length(p.xz);
    float lit = step(-0.02, u) * smoothstep(u - 0.004, u + 0.012, uHead);
    float spark = exp(-abs(uHead - u) * 45.0) * step(uHead, 0.999);
    return exp(-dy * dy * 26.0 - dr * dr * 7.0) * lit * (0.75 + 2.0 * spark);
  }`;

function material(vertexShader, fragmentShader, options = {}) {
  return new THREE.ShaderMaterial({
    uniforms, vertexShader: COMMON + vertexShader, fragmentShader: COMMON + fragmentShader, ...options
  });
}
const GLOW = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
function add(parent, object, order = 0) {
  object.frustumCulled = false; object.renderOrder = order; parent.add(object); return object;
}

/* ---------- 4. NỀN TRỜI, MẶT ĐẤT, THÂN CÂY ---------- */
add(scene, new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material(
  `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
  `varying vec2 vUv; void main() {
     float d = length((vUv - vec2(0.5, 0.42)) * vec2(1.25, 1.1));
     vec3 c = mix(vec3(0.065, 0.27, 0.215), vec3(0.008, 0.055, 0.075), smoothstep(0.0, 0.72, d));
     gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 160.0, 1.0);   // nhiễu nhẹ để không bị sọc màu
   }`, { depthTest: false, depthWrite: false })), -10);

const ground = add(tree, new THREE.Mesh(new THREE.CircleGeometry(6, 96), material(
  `varying vec2 vPos; void main() { vPos = vec2(position.x, -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  `varying vec2 vPos; void main() {
     float r = length(vPos);
     vec3 c = mix(vec3(0.42, 0.58, 0.64), vec3(0.2, 0.36, 0.42), smoothstep(0.5, 4.5, r));
     c *= 0.94 + 0.12 * noise(vPos * 5.0);
     float grown = smoothstep(0.0, 0.18, uHead);
     c *= 1.0 - 0.78 * grown * exp(-r * r * 0.42);                       // bóng của tán cây
     float pools = pow(noise(vPos * 1.35 + 7.0), 2.0) * exp(-pow(r - 2.3, 2.0) * 2.4);
     c += vec3(1.0, 0.68, 0.34) * pools * grown * 0.6;                   // vệt sáng vàng của đèn
     vec2 cell = floor(vPos * 38.0), local = fract(vPos * 38.0) - 0.5;
     float glint = step(0.965, hash(cell)) * smoothstep(0.32, 0.0, length(local));
     c += glint * (0.35 + 0.35 * sin(uTime * 2.0 + hash(cell + 3.0) * 40.0)); // tuyết lấp lánh
     gl_FragColor = vec4(c, smoothstep(5.0, 2.2, r) * 0.93);
   }`, { transparent: true, depthWrite: false })), -5);
ground.rotation.x = -Math.PI / 2;

const trunkGeometry = new THREE.CylinderGeometry(0.05, 0.2, 1, 20, 1);
trunkGeometry.translate(0, 0.5, 0);       // đặt gốc ở y = 0 để phóng to theo chiều cao
const trunk = add(tree, new THREE.Mesh(trunkGeometry, material(
  `varying vec3 vN; varying vec2 vUv; void main() { vUv = uv; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  `varying vec3 vN; varying vec2 vUv; void main() {
     vec3 n = normalize(vN);
     float bark = noise(vec2(vUv.x * 34.0, vUv.y * 9.0));
     vec3 c = mix(vec3(0.15, 0.055, 0.03), vec3(0.42, 0.18, 0.1), bark);
     gl_FragColor = vec4(c * (0.35 + 0.85 * max(dot(n, normalize(vec3(-0.4, 0.4, 0.8))), 0.0)), 1.0);
   }`)));

let needles;                              // giữ lại để giảm số lá khi máy yếu
/* ---------- 5. CÀNH VÀ LÁ KIM ----------
   Mỗi lá kim chỉ là MỘT tam giác mảnh. Hơn 100.000 lá được vẽ trong một lần
   nhờ "instancing": GPU lặp lại cùng một tam giác với dữ liệu khác nhau.   */
{
  const bases = [], dirs = [], pivots = [], infos = [], lights = [];
  // info = (thời điểm mọc, độ rộng, độ sáng ngẫu nhiên, 1 nếu là gỗ)
  function needle(p, d, length, pivotY, birth, width, shade, wood) {
    bases.push(p.x, p.y, p.z);
    dirs.push(d.x * length, d.y * length, d.z * length);
    pivots.push(pivotY);
    infos.push(birth, width, shade, wood);
    // Tính sẵn ánh đèn hắt lên lá, để GPU khỏi tính lại ở mỗi khung hình
    const span = TREE_TOP - TREE_BOTTOM, h = (p.y - TREE_BOTTOM) / span, r = Math.hypot(p.x, p.z);
    const a = ((Math.atan2(p.z, p.x) / TAU) % 1 + 1) % 1, u = (Math.floor(h * TURNS - a + 0.5) + a) / TURNS;
    const dy = (h - u) * span, dr = radiusAt(u) - r, ds = Math.hypot(r, p.y - TREE_TOP - 0.35) * 1.25;
    lights.push(u < -0.02 ? 0 : Math.exp(-dy * dy * 26 - dr * dr * 7), u, Math.min(1.1, r / radiusAt(h)), Math.exp(-ds * ds));
  }
  const UP = new THREE.Vector3(0, 1, 0);
  const V = () => new THREE.Vector3();

  // Phủ lá quanh một đoạn que từ "from" theo hướng "dir"
  function coverStick(from, dir, length, pivotY, birth, spacing, shade) {
    const side = V().crossVectors(dir, UP).normalize();
    const top  = V().crossVectors(side, dir);
    needle(from, dir, length, pivotY, birth, 0.011, shade, 1);
    const count = Math.max(4, Math.round(length / spacing / NEEDLE_GAP));
    for (let i = 0; i < count; i++) {
      const s = (i + rand()) / count, a = rand(0, TAU);
      const p = from.clone().addScaledVector(dir, length * s);
      const d = dir.clone().multiplyScalar(rand(0.65, 1.05))
        .addScaledVector(side, Math.cos(a)).addScaledVector(top, Math.sin(a) * 0.75).normalize();
      needle(p, d, rand(0.1, 0.17) * (1 - 0.3 * s), pivotY, birth + s * 0.12, rand(0.007, 0.011) * NEEDLE_WIDTH, shade * rand(0.7, 1.3), 0);
    }
  }

  for (let i = 0; i < BRANCHES; i++) {
    const h = 1 - Math.pow(1 - (i + 0.5) / BRANCHES, 0.62);   // phía dưới to nên cần nhiều cành hơn
    const angle = i * GOLDEN_ANGLE + rand(-0.2, 0.2);
    const reach = radiusAt(h) * rand(0.78, 1.04);
    const lift  = -0.3 + 1.25 * Math.pow(h, 5);               // cành thấp rủ xuống, cành ngọn vươn lên
    const out   = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const pivotY = heightAt(h) + 0.12 * reach + rand(-0.05, 0.05);
    const birth = Math.max(GROW_START - 0.25, passTime(h, angle) - 0.85) + rand(0, 0.35);
    const shade = rand(0.8, 1.2);
    const point = s => out.clone().multiplyScalar(reach * s).setY(pivotY + reach * (lift * s + 0.2 * s * s));

    const parts = Math.max(3, Math.round(reach * 4.2));
    for (let k = 0; k < parts; k++) {
      const s0 = k / parts, a = point(s0), b = point((k + 1) / parts);
      const dir = b.clone().sub(a), length = dir.length(); dir.normalize();
      const t = birth + s0 * 0.35;
      coverStick(a, dir, length, pivotY, t, s0 < 0.35 ? 0.035 : 0.016, shade);
      if (s0 < 0.2) continue;                                 // sát thân thì khỏi mọc nhánh con
      for (const sign of [-1, 1]) {
        const side = V().crossVectors(UP, dir).multiplyScalar(sign);
        const d = dir.clone().multiplyScalar(rand(0.7, 1)).addScaledVector(side, rand(0.6, 0.95));
        d.y += rand(-0.12, 0.2);
        coverStick(a, d.normalize(), (0.13 + 0.3 * reach * (1 - s0) * 0.7) * rand(0.8, 1.2), pivotY, t + 0.1, 0.017, shade);
      }
    }
  }

  // Xáo trộn thứ tự lá: khi máy yếu, bớt lá ở cuối danh sách thì cây thưa đều chứ không trụi một chỗ
  const order = pivots.map((_, i) => i), isWood = i => infos[i * 4 + 3];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand(0, i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const sorted = [...order.filter(isWood), ...order.filter(i => !isWood(i))];
  const pack = (list, size) => {
    const out = new Float32Array(list.length);
    sorted.forEach((from, to) => { for (let k = 0; k < size; k++) out[to * size + k] = list[from * size + k]; });
    return new THREE.InstancedBufferAttribute(out, size);
  };
  const g = needles = new THREE.InstancedBufferGeometry();
  // x = trái/phải, y = dọc theo lá (0 là gốc, 1 là mũi nhọn)
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  g.setAttribute('aBase', pack(bases, 3));
  g.setAttribute('aDir', pack(dirs, 3));
  g.setAttribute('aPivot', pack(pivots, 1));
  g.setAttribute('aInfo', pack(infos, 4));
  g.setAttribute('aLight', pack(lights, 4));
  g.instanceCount = g.userData.full = pivots.length;

  add(tree, new THREE.Mesh(g, material(`
    attribute vec3 aBase, aDir; attribute float aPivot; attribute vec4 aInfo, aLight;
    varying vec3 vColor;
    // Xoay cành quanh chỗ gắn vào thân: lúc đầu gập lên, sau đó bung ra
    vec3 fold(vec3 p, vec3 out3, float angle) {
      float r = dot(p, out3); vec3 rest = p - out3 * r - vec3(0.0, p.y, 0.0);
      return rest + out3 * (r * cos(angle) - p.y * sin(angle)) + vec3(0.0, r * sin(angle) + p.y * cos(angle), 0.0);
    }
    void main() {
      float grow = spring(uTime - aInfo.x, 3.3, 2.5);
      vec3 tip = aBase + aDir;
      vec3 out3 = normalize(vec3(aBase.x, 0.0, aBase.z) + vec3(1e-4, 0.0, 0.0));
      vec3 pivot = vec3(0.0, aPivot, 0.0);
      float angle = (1.0 - grow) * 1.15
        + 0.009 * sin(uTime * 0.9 + out3.x * 2.0 + aPivot) + 0.005 * sin(uTime * 1.7 + out3.z * 4.0 + aPivot * 3.0);  // gió nhẹ
      vec3 a = pivot + fold(aBase - pivot, out3, angle) * grow;
      vec3 b = pivot + fold(tip - pivot, out3, angle) * grow;
      vec3 va = (modelViewMatrix * vec4(a, 1.0)).xyz, vb = (modelViewMatrix * vec4(b, 1.0)).xyz;
      // Luôn quay mặt rộng của lá về phía camera
      vec3 side = normalize(cross(vb - va, va) + vec3(1e-6));
      vec3 p = mix(va, vb, position.y) + side * position.x * max(aInfo.y, 0.5 * -va.z / uPixel) * smoothstep(0.0, 0.15, grow);  // không mảnh hơn nửa pixel, tránh lấp lánh khi xoay
      gl_Position = projectionMatrix * vec4(p, 1.0);

      // Màu: càng gần thân càng tối, mũi lá sáng hơn, cộng ánh vàng của đèn
      float depth = aLight.z;
      vec3 n = normalize(mat3(modelViewMatrix) * normalize(out3 + vec3(0.0, 0.45, 0.0) + normalize(aDir) * 0.8));
      float light = 0.38 + 0.85 * max(dot(n, normalize(vec3(-0.35, 0.65, 0.65))), 0.0);
      vec3 leaf = mix(vec3(0.02, 0.085, 0.06), vec3(0.085, 0.31, 0.17), depth * depth) * aInfo.z;
      leaf = mix(leaf, leaf * 1.5 + vec3(0.01, 0.03, 0.015), position.y);
      vec3 c = mix(leaf, vec3(0.17, 0.09, 0.05), aInfo.w) * light * (0.35 + 0.65 * depth);
      c += vec3(1.0, 0.42, 0.06) * aLight.x * smoothstep(aLight.y - 0.004, aLight.y + 0.02, uHead)
        * (0.75 + 2.0 * exp(-abs(uHead - aLight.y) * 40.0) * step(uHead, 0.999)) * 0.42;
      c += vec3(0.8, 0.36, 0.06) * uStar * aLight.w * 0.9;
      vColor = c;
    }`,
    `varying vec3 vColor; void main() { gl_FragColor = vec4(vColor, 1.0); }`, { side: THREE.DoubleSide })));
}

/* ---------- 6. DÂY ĐÈN XOẮN ỐC ---------- */
function garlandPoint(u) {
  const a = u * TURNS * TAU, r = radiusAt(u) + 0.07;
  return new THREE.Vector3(Math.cos(a) * r, heightAt(u) - 0.02, Math.sin(a) * r);
}
{
  class Spiral extends THREE.Curve { getPoint(u) { return garlandPoint(u); } }
  // getPoint giữ đúng u, nên lấy mẫu trực tiếp thay cho TubeGeometry (vốn chia theo độ dài)
  const curve = new Spiral(); curve.getPointAt = u => garlandPoint(u); curve.getTangentAt = u => curve.getTangent(u);
  add(tree, new THREE.Mesh(new THREE.TubeGeometry(curve, 700, 0.006, 5), material(
    `varying float vU; void main() { vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    `varying float vU; void main() {
       if (vU > uHead) discard;                                // phần dây chưa leo tới thì bỏ qua
       float hot = exp(-(uHead - vU) * 55.0) * step(uHead, 0.999);
       gl_FragColor = vec4(mix(vec3(0.16, 0.13, 0.04), vec3(1.0, 0.86, 0.45), hot), 1.0);
     }`)));
  // Vệt sáng kéo sau tia lửa
  add(tree, new THREE.Mesh(new THREE.TubeGeometry(curve, 700, 0.04, 6), material(
    `varying float vU; void main() { vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    `varying float vU; void main() {
       if (vU > uHead || uHead > 0.999) discard;
       gl_FragColor = vec4(vec3(1.0, 0.62, 0.2) * exp(-(uHead - vU) * 48.0) * 0.6, 1.0);
     }`, GLOW)), 3);

  // Bóng đèn: mỗi bóng là một chấm vuông, shader vẽ thành quầng tròn
  const pos = [], info = [], color = [];
  function bulb(p, u, size, hex) {
    pos.push(p.x, p.y, p.z); info.push(u, size, rand(0, TAU));
    const c = new THREE.Color(hex); color.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < BULBS; i++) {
    const u = 1 - Math.sqrt(1 - (i + 0.5) / BULBS * 0.985);    // vòng dưới dài hơn nên cần nhiều bóng hơn
    bulb(garlandPoint(u), u, 0.34, i % 9 === 4 ? '#ff1c12' : '#ff9420');
  }
  for (let i = 0; i < FAIRY_LIGHTS; i++) {
    const h = 1 - Math.sqrt(1 - rand(0, 0.95)), a = rand(0, TAU), r = radiusAt(h) * rand(0.88, 1.02);
    bulb(new THREE.Vector3(Math.cos(a) * r, heightAt(h), Math.sin(a) * r), garlandProgress(h, a), 0.11, '#ffa62b');
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aInfo',    new THREE.Float32BufferAttribute(info, 3));
  g.setAttribute('aColor',   new THREE.Float32BufferAttribute(color, 3));
  add(tree, new THREE.Points(g, material(
    `attribute vec3 aInfo, aColor; varying vec3 vColor; varying float vPower;
     void main() {
       float on = smoothstep(aInfo.x, aInfo.x + 0.012, uHead);
       vPower = on * (0.78 + 0.22 * sin(uTime * 2.4 + aInfo.z));             // nhấp nháy
       float flash = 1.0 + 0.9 * exp(-max(uHead - aInfo.x, 0.0) * 40.0) * step(uHead, 0.999);
       vColor = aColor;
       vec4 mv = modelViewMatrix * vec4(position, 1.0);
       mv.xyz *= 1.0 - 0.07 / length(mv.xyz);                                // nhích về phía camera để dây không cắt ngang bóng
       gl_Position = projectionMatrix * mv;
       gl_PointSize = aInfo.y * on * flash * uPixel / -mv.z;
     }`,
    `varying vec3 vColor; varying float vPower;
     void main() {
       float d = length(gl_PointCoord - 0.5) * 2.0;
       if (d > 1.0) discard;
       float halo = pow(1.0 - d, 2.6) * 0.75, core = smoothstep(0.3, 0.12, d);
       gl_FragColor = vec4((vColor * halo + mix(vColor, vec3(1.0, 0.93, 0.68), 0.6) * core) * vPower, 1.0);
     }`, GLOW)), 4);
}
// Tia lửa dẫn đầu và quầng sáng ngôi sao: hai ảnh tròn mờ
function glowSprite(size, color, power) {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: power } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uPower; varying vec2 vUv; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(uColor * pow(max(1.0 - d, 0.0), 2.6) * uPower, 1.0); }`,
    ...GLOW
  }));
  return s;
}
const spark = add(tree, glowSprite(1.0, '#ffc860', 1.6), 5);

/* ---------- 7. QUẢ CHÂU ---------- */
{
  // Gộp quả cầu + chóp kim loại + vòng treo thành một khối, có cờ aMetal để tô màu khác
  const parts = [
    [new THREE.SphereGeometry(1, 28, 20).translate(0, -1.3, 0), 0],
    [new THREE.CylinderGeometry(0.24, 0.27, 0.24, 14).translate(0, -0.26, 0), 1],
    [new THREE.TorusGeometry(0.15, 0.035, 6, 14).translate(0, -0.03, 0), 1]
  ];
  const pos = [], nor = [], metal = [], index = [];
  for (const [part, isMetal] of parts) {
    const offset = pos.length / 3;
    pos.push(...part.attributes.position.array); nor.push(...part.attributes.normal.array);
    for (let i = 0; i < part.attributes.position.count; i++) metal.push(isMetal);
    for (const i of part.index.array) index.push(i + offset);
  }
  const place = [], info = [], color = [];
  for (let i = 0; i < BAUBLES; i++) {
    const h = 0.93 * (1 - Math.pow(1 - (i + 0.5) / BAUBLES, 0.6)) - 0.01;
    const a = i * GOLDEN_ANGLE + rand(-0.25, 0.25), r = radiusAt(h) + rand(0.03, 0.12);
    const size = rand(0.085, 0.145) * (1 - 0.25 * h);
    place.push(Math.cos(a) * r, heightAt(h) + 0.06, Math.sin(a) * r, size);
    info.push(passTime(h, a) + rand(0.1, 0.45), rand(0, TAU));
    const c = new THREE.Color(BAUBLE_COLORS[Math.floor(rand(0, BAUBLE_COLORS.length))]); color.push(c.r, c.g, c.b);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal',   new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aMetal',   new THREE.Float32BufferAttribute(metal, 1));
  g.setAttribute('aPlace',   new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  g.setAttribute('aInfo',    new THREE.InstancedBufferAttribute(new Float32Array(info), 2));
  g.setAttribute('aColor',   new THREE.InstancedBufferAttribute(new Float32Array(color), 3));
  g.instanceCount = BAUBLES;
  add(tree, new THREE.Mesh(g, material(
    `attribute float aMetal; attribute vec4 aPlace; attribute vec2 aInfo; attribute vec3 aColor;
     varying vec3 vN, vView, vColor; varying float vMetal, vWarm;
     void main() {
       float age = max(uTime - aInfo.x, 0.0);
       float size = aPlace.w * spring(age, 5.0, 6.0);
       // Con lắc tắt dần: biên độ giảm theo exp(), cộng chút đung đưa vì gió
       float swing = 0.75 * exp(-age * 1.5) * sin(age * 7.0) + 0.035 * sin(uTime * 1.4 + aInfo.y);
       float c = cos(swing), s = sin(swing);
       mat3 turn = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
       float a = atan(aPlace.z, aPlace.x) - PI2 / 4.0;
       mat3 face = mat3(cos(a), 0.0, sin(a), 0.0, 1.0, 0.0, -sin(a), 0.0, cos(a));
       vec4 mv = modelViewMatrix * vec4(aPlace.xyz + face * turn * position * size, 1.0);
       vN = normalMatrix * (face * turn * normal); vView = -mv.xyz;
       vColor = aColor; vMetal = aMetal; vWarm = garlandGlow(aPlace.xyz);
       gl_Position = projectionMatrix * mv;
     }`,
    `varying vec3 vN, vView, vColor; varying float vMetal, vWarm;
     float box(vec2 p, vec2 c, vec2 s) { vec2 d = abs(p - c) - s; return smoothstep(0.05, -0.02, max(d.x, d.y)); }
     void main() {
       vec3 n = normalize(vN), v = normalize(vView), r = reflect(-v, n);
       float facing = max(dot(n, v), 0.0), rim = pow(1.0 - facing, 3.0);
       vec3 base = mix(vColor, vec3(0.85, 0.58, 0.2), vMetal);
       float light = 0.22 + 0.8 * max(dot(n, normalize(vec3(-0.45, 0.6, 0.65))), 0.0);
       vec3 c = base * light * (0.45 + 0.75 * facing);
       c += base * 0.35 * smoothstep(-0.2, -0.9, r.y);                       // mặt đất hắt sáng từ dưới lên
       c += mix(vec3(0.16, 0.36, 0.34), base, 0.4) * rim * 0.75;             // viền kính
       float window = box(r.xy, vec2(-0.5, 0.52), vec2(0.13, 0.2)) + 0.45 * box(r.xy, vec2(0.62, 0.3), vec2(0.06, 0.16));
       c += vec3(1.0, 0.95, 0.86) * window * step(0.0, r.z + 0.4) * 0.85;    // ô sáng phản chiếu
       float dots = pow(max(sin(atan(r.x, r.z) * 9.0), 0.0), 18.0) * exp(-pow((r.y + 0.12) * 16.0, 2.0));
       c += vec3(1.0, 0.7, 0.25) * (dots * 0.8 + vWarm * 0.22);              // đèn phản chiếu
       gl_FragColor = vec4(c, 1.0);
     }`)));
}

/* ---------- 8. NGÔI SAO ---------- */
const star = new THREE.Group();
{
  const outer = 0.52, inner = 0.215, depth = 0.15, pos = [];
  const corner = i => {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? inner : outer;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  };
  for (let i = 0; i < 10; i++) {          // 10 mặt trước + 10 mặt sau
    pos.push(0, 0, depth, ...corner(i), ...corner(i + 1));
    pos.push(0, 0, -depth, ...corner(i + 1), ...corner(i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();               // mỗi mặt một hướng nên trông như gấp giấy
  add(star, new THREE.Mesh(g, material(
    `varying vec3 vN; void main() { vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    `varying vec3 vN; void main() {
       float l = dot(normalize(vN), normalize(vec3(-0.55, 0.6, 0.6))) * 0.5 + 0.5;
       vec3 c = mix(vec3(0.72, 0.33, 0.04), vec3(1.0, 0.72, 0.2), smoothstep(0.3, 0.72, l));
       gl_FragColor = vec4(mix(c, vec3(1.0, 0.95, 0.62), smoothstep(0.72, 0.98, l)), 1.0);
     }`)));
  star.position.y = TREE_TOP + 0.58;
  tree.add(star);
}
const starGlow = add(tree, glowSprite(2.6, '#ffb03a', 0.4), 2);
starGlow.position.copy(star.position);

/* ---------- 9. TUYẾT ---------- */
{
  const pos = [], info = [];
  for (let i = 0; i < SNOWFLAKES; i++) {
    pos.push(rand(-9, 9), rand(0, 11), rand(-7, 5));
    info.push(rand(0.12, 0.4), rand(0.018, 0.06), rand(0, TAU));    // tốc độ rơi, kích thước, pha
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aInfo',    new THREE.Float32BufferAttribute(info, 3));
  add(scene, new THREE.Points(g, material(
    `attribute vec3 aInfo; varying float vFade; void main() {
       vec3 p = position;
       p.y = mod(p.y - uTime * aInfo.x, 11.0) - 1.0;                         // rơi hết thì quay lại đỉnh
       p.x += sin(uTime * 0.5 + aInfo.z) * 0.3; p.z += cos(uTime * 0.4 + aInfo.z) * 0.2;
       vFade = smoothstep(-1.0, 0.5, p.y) * (0.45 + 0.4 * sin(aInfo.z * 3.0));
       vec4 mv = viewMatrix * vec4(p, 1.0);
       gl_Position = projectionMatrix * mv; gl_PointSize = max(aInfo.y * uPixel / -mv.z, 1.5);
     }`,
    `varying float vFade; void main() {
       float a = smoothstep(1.0, 0.25, length(gl_PointCoord - 0.5) * 2.0);
       gl_FragColor = vec4(vec3(0.82, 0.93, 0.95) * a * max(vFade, 0.08), 1.0);
     }`, GLOW)), 6);
}

/* ---------- 10. ĐIỀU KHIỂN VÀ VÒNG LẶP VẼ ---------- */
let time = calm ? INTRO_END : 0;          // người dùng tắt hiệu ứng thì hiện luôn cây hoàn chỉnh
let paused = calm, spin = 0.4, tilt = 0.13, spinGoal = spin, tiltGoal = tilt, velocity = 0, dragging = false, lastX = 0, lastY = 0, lastFrame = 0;

const pauseButton = document.getElementById('pause'), pauseIcon = document.getElementById('pauseIcon');
function setPaused(value) {
  paused = value;
  pauseIcon.setAttribute('d', paused ? 'M8 5l11 7-11 7z' : 'M9 6v12M15 6v12');
  pauseButton.setAttribute('aria-label', paused ? 'Chạy tiếp' : 'Tạm dừng');
}
function replay() { clearTimers(); setStep('tree'); time = 0; setPaused(false); }
setPaused(paused);
pauseButton.addEventListener('click', () => setPaused(!paused));
document.getElementById('replay').addEventListener('click', replay);

canvas.addEventListener('pointerdown', e => {
  dragging = true; velocity = 0; lastX = e.clientX; lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = (e.clientX - lastX) * 0.007;
  spinGoal -= dx; velocity = -dx * 60;        // nhớ tốc độ để thả tay ra cây còn trôi tiếp
  tiltGoal = Math.min(0.55, Math.max(0.03, tiltGoal + (e.clientY - lastY) * 0.003));
  lastX = e.clientX; lastY = e.clientY;
});
for (const name of ['pointerup', 'pointercancel']) canvas.addEventListener(name, () => {
  dragging = false; canvas.classList.remove('dragging');
});
addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') spinGoal += 0.15;
  else if (e.key === 'ArrowRight') spinGoal -= 0.15;
  else if (e.key === 'Escape') closeCard();
  else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) replay();
  else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); setPaused(!paused); }
});

let distance = 16, quality = 1;           // quality: 1 = đẹp nhất, giảm dần nếu máy chậm
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, SMALL ? 1.75 : 2) * (0.4 + 0.6 * quality));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  distance = Math.max(4.5 / half, 2.95 / (half * camera.aspect));   // lùi đủ xa để thấy cả cây
  uniforms.uPixel.value = renderer.domElement.height / 2 / half;
}
addEventListener('resize', resize); resize();

const easeOut = x => 1 - Math.pow(1 - clamp01(x), 3);
const spring = (x, k, w) => { x = Math.max(x, 0); return 1 - Math.exp(-k * x) * (Math.cos(w * x) + k / w * Math.sin(w * x)); };
const smooth = x => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };   // êm ở cả hai đầu

// Vẽ một khung hình: mọi thứ đều tính từ biến "time", nên tua lại chỉ cần đặt time = 0
function drawFrame() {
  const head = headAt(time);
  uniforms.uTime.value = time;
  uniforms.uHead.value = head;

  trunk.scale.set(1, Math.max(0.001, smooth(time / 1.1) * (1.0 + (TREE_TOP - 1.0) * head)), 1);
  trunk.visible = time > 0;

  spark.visible = head > 0 && head < 1;
  spark.position.copy(garlandPoint(head));

  const pop = spring(time - STAR_TIME, 4.2, 5.6);
  star.visible = starGlow.visible = time > STAR_TIME;
  star.scale.setScalar(Math.max(0.001, pop));
  // Sao xoay tít khi bật ra rồi quay mặt về camera
  star.rotation.y = -tree.rotation.y + (1 - easeOut((time - STAR_TIME) / 1.3)) * TAU + Math.sin(time * 0.6) * 0.12;
  starGlow.material.uniforms.uPower.value = clamp01(pop) * (0.36 + 0.06 * Math.sin(time * 2));
  uniforms.uStar.value = clamp01(pop);

  tree.rotation.y = -spin;
  // Khi phong bì hiện ra, camera lùi nhẹ và cây nhích lên để chừa chỗ
  const room = smooth((time - STAR_TIME - 0.3) / 2.4);
  // Lúc cây mọc, camera từ gần gốc lùi dần và ngước lên theo ngọn
  const pull = smooth(time / (STAR_TIME + 0.4)), near = camera.aspect < 1 ? 0.94 : 0.74;
  const far = distance * (near + (1 - near) * pull + 0.16 * room), aim = 2.3 + 1.25 * pull - 0.62 * room;
  camera.position.set(0, aim + Math.sin(tilt) * far, Math.cos(tilt) * far);
  camera.lookAt(0, aim, 0);
  renderer.render(scene, camera);
}

// Máy vẽ không kịp thì bớt lá và độ phân giải, nhờ vậy chuyển động vẫn mượt
let slowSum = 0, slowCount = 0;
function watchSpeed(ms) {
  if (ms > 250) return;                   // vừa chuyển tab về, bỏ qua
  slowSum += ms;
  if (++slowCount < 45) return;
  if (slowSum / slowCount > 21 && quality > 0.5) {
    quality = Math.max(0.5, quality * 0.8);
    needles.instanceCount = Math.round(needles.userData.full * quality);
    resize();
  }
  slowSum = slowCount = 0;
}

let frames = 0, smoothDt = 1 / 60;
function loop(now) {
  requestAnimationFrame(loop);
  const ms = now - lastFrame; lastFrame = now;
  // Vài khung đầu máy còn đang nạp dữ liệu nên chưa cho đồng hồ chạy, tránh khựng ở đầu
  if (++frames < 6) { drawFrame(); return; }
  if (frames === 6) canvas.classList.add('ready');
  // Lấy trung bình trượt khoảng cách giữa hai khung hình để thời gian trôi đều
  smoothDt += (Math.min(0.05, ms / 1000) - smoothDt) * 0.25;
  const dt = smoothDt;
  if (!paused) time += dt;
  velocity *= Math.exp(-(dragging ? 12 : 2.2) * dt);   // giữ yên tay rồi mới thả thì cây không trôi
  if (!dragging) spinGoal += (velocity + (paused ? 0 : SPIN_SPEED)) * dt;
  const follow = 1 - Math.exp(-13 * dt);  // cây đuổi theo tay một cách mềm mại
  spin += (spinGoal - spin) * follow; tilt += (tiltGoal - tilt) * follow;
  if (time >= INTRO_END && step() === 'tree') setStep('ready');   // cây xong thì đưa phong bì ra

  // Lúc mở thiệp, cây đứng yên làm nền: thiệp mở mượt hơn, điện thoại đỡ nóng và đỡ tốn pin
  if (['untie', 'flap', 'rise', 'open'].includes(step())) return;
  watchSpeed(ms);
  drawFrame();
}
// Vẽ thử cây hoàn chỉnh một lần khi màn hình còn tối, để GPU chuẩn bị sẵn mọi thứ
{ const start = time; time = INTRO_END + 3; drawFrame(); time = start; }
requestAnimationFrame(loop);
