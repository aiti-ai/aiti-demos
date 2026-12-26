// Forbidden City 3D explorer — free orbit camera, dusk/snow toggle, landmark info.
import * as THREE from "./three.module.min.js";
import { createForbiddenCity } from "./palace.js";

const STR = {
  zh: {
    brandTitle: "紫禁城",
    brandSub: "程序化建模 · 自由视角 · 点击地标",
    dusk: "黄昏",
    snow: "雪景",
    tour: "自动巡游",
    tourStop: "暂停巡游",
    labels: "地标",
    reset: "重置",
    langBtn: "EN",
    hint: "拖拽旋转 · 右键平移 · 滚轮缩放 · 点击地标",
    note: "AI 快速程序化建模（写意级 · 非测绘复原）",
    loading: "正在搭建紫禁城…",
    loadingSnow: "正在降雪…",
    cardKicker: "地标 · LANDMARK",
    cardGo: "前往此处",
    watchFilm: "▶ 观看成片视频",
    allVideos: "全部演示视频 ↗",
    docTitle: "紫禁城 · 3D 探索",
  },
  en: {
    brandTitle: "Forbidden City",
    brandSub: "Procedural model · free camera · click a landmark",
    dusk: "Dusk",
    snow: "Snow",
    tour: "Auto tour",
    tourStop: "Pause tour",
    labels: "Labels",
    reset: "Reset",
    langBtn: "中文",
    hint: "Drag to orbit · right-drag to pan · scroll to zoom · click a landmark",
    note: "Fast AI procedural model (stylised, not survey-grade)",
    loading: "Building the Forbidden City…",
    loadingSnow: "Letting it snow…",
    cardKicker: "LANDMARK · 地标",
    cardGo: "Fly here",
    watchFilm: "▶ Watch the film",
    allVideos: "All demo videos ↗",
    docTitle: "Forbidden City · 3D Explorer",
  },
};

const PRESET_DEFS = [
  { key: "overview", zh: "中轴总览", en: "Axis overview", pos: [0, 270, 930], look: [0, 8, -70], fov: 40 },
  { key: "wumen", zh: "午门", en: "Meridian Gate", pos: [92, 44, 640], look: [0, 24, 505], fov: 42 },
  { key: "jinshui", zh: "金水桥", en: "Golden Water bridges", pos: [-62, 13, 465], look: [8, 9, 385], fov: 46 },
  { key: "taihemen", zh: "太和门", en: "Gate of Supreme Harmony", pos: [-25, 22, 400], look: [0, 12, 352], fov: 46 },
  { key: "taihedian", zh: "太和殿", en: "Hall of Supreme Harmony", pos: [-82, 48, 258], look: [0, 30, 165], fov: 42 },
  { key: "rear", zh: "后三宫", en: "Inner palaces", pos: [58, 44, -60], look: [0, 22, -172], fov: 44 },
  { key: "garden", zh: "御花园", en: "Imperial Garden", pos: [10, 22, -235], look: [0, 12, -290], fov: 46 },
  { key: "shenwumen", zh: "神武门", en: "Gate of Divine Prowess", pos: [0, 30, -390], look: [0, 20, -490], fov: 44 },
  { key: "corner", zh: "角楼", en: "Corner tower", pos: [315, 28, 430], look: [372, 24, 476], fov: 44 },
];

const LANDMARK_INFO = {
  wumen: {
    zh: "午门", en: "Meridian Gate",
    descZh: "紫禁城的正南门，平面呈凹字形：城台上是重檐庑殿顶城楼，两翼为雁翅楼与四座角亭。",
    descEn: "The southern gate: a U-shaped platform carrying a double-eave hip-roof tower, with wing galleries and four corner pavilions.",
  },
  jinshui: {
    zh: "内金水桥", en: "Inner Golden Water Bridges",
    descZh: "五座汉白玉石桥横跨内金水河，正中御路桥最宽，正对太和门与太和殿。",
    descEn: "Five white-marble arched bridges over the Inner Golden Water River; the central imperial bridge is the widest.",
  },
  taihemen: {
    zh: "太和门", en: "Gate of Supreme Harmony",
    descZh: "太和殿院落的正门，重檐歇山顶，两侧有昭德门、贞度门，门前一对铜狮。",
    descEn: "The main gate to the Hall of Supreme Harmony courtyard, a double-eave hip-and-gable hall flanked by Zhaode and Zhendu gates and bronze lions.",
  },
  taihedian: {
    zh: "太和殿", en: "Hall of Supreme Harmony",
    descZh: "重檐庑殿顶、面阔十一间，立于三层汉白玉台基之上；月台陈设日晷、嘉量、铜龟铜鹤与香炉。",
    descEn: "Double-eave hip roof, eleven bays, on a three-tier marble terrace with sundial, jialiang, bronze turtle and crane, and incense burners.",
  },
  zhonghedian: {
    zh: "中和殿", en: "Hall of Central Harmony",
    descZh: "方形四角攒尖顶，位于太和殿与保和殿之间，是大典前皇帝小憩与受贺之处。",
    descEn: "A square hall with a pyramidal roof between the two larger halls; the emperor rested here before ceremonies.",
  },
  baohedian: {
    zh: "保和殿", en: "Hall of Preserving Harmony",
    descZh: "重檐歇山顶、面阔九间，清代殿试在此举行；殿后即为乾清门广场。",
    descEn: "A double-eave hip-and-gable hall of nine bays; the imperial examinations were held here in the Qing dynasty.",
  },
  qianqingmen: {
    zh: "乾清门", en: "Gate of Heavenly Purity",
    descZh: "内廷正门，单檐歇山顶，门前一对鎏金铜狮，将外朝与后三宫分开。",
    descEn: "The entrance to the inner court, a single-eave hip-and-gable gate guarded by a pair of gilded lions.",
  },
  qianqinggong: {
    zh: "乾清宫", en: "Palace of Heavenly Purity",
    descZh: "后三宫之首，重檐庑殿顶；月台两侧陈设江山社稷金殿，殿前有铜缸与香炉。",
    descEn: "The first of the three inner palaces, with a double-eave hip roof; golden miniature shrines flank the terrace.",
  },
  jiaotaidian: {
    zh: "交泰殿", en: "Hall of Union",
    descZh: "方形四角攒尖顶，位于乾清宫与坤宁宫之间，取“天地交泰”之意。",
    descEn: "A square pyramidal-roof hall between the Palace of Heavenly Purity and the Palace of Earthly Tranquility.",
  },
  kunninggong: {
    zh: "坤宁宫", en: "Palace of Earthly Tranquility",
    descZh: "后三宫最北一座，重檐庑殿顶，明代为皇后寝宫，清代改作萨满祭神之所。",
    descEn: "The northernmost inner palace, a double-eave hip-roof hall; the empress's residence in the Ming dynasty.",
  },
  yuhuayuan: {
    zh: "御花园", en: "Imperial Garden",
    descZh: "古柏与亭台之间，钦安殿居中，东北角为堆秀山与御景亭，东西有万春亭、千秋亭。",
    descEn: "Ancient cypresses, pavilions and the Qin'an Hall, with the Dui-xiu rockery and Yujing Pavilion in the north-east corner.",
  },
  shenwumen: {
    zh: "神武门", en: "Gate of Divine Prowess",
    descZh: "紫禁城的北门，城台上为重檐庑殿顶城楼，与午门南北呼应，门外即景山。",
    descEn: "The northern gate with a double-eave hip-roof tower on a brick platform, facing Jingshan Hill.",
  },
};

const EXTRA_LANDMARKS = [
  { id: "jiaolou", zh: "角楼", en: "Corner Tower", pos: [372, 30, 476], r: 42,
    descZh: "宫城四角的角楼，三重檐十字脊，是紫禁城轮廓中最精巧的建筑之一。",
    descEn: "A triple-eaved cross-ridge tower on the palace wall corner." },
  { id: "jingshan", zh: "景山", en: "Jingshan Hill", pos: [0, 42, -590], r: 96,
    descZh: "宫城北侧的景山，万春亭立于山顶，是俯瞰紫禁城中轴线的最佳位置。",
    descEn: "The hill north of the palace, crowned by the Wanchun Pavilion." },
];

// ── renderer / camera ────────────────────────────────────────────────────────
const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.5, 7000);
const tmpV = new THREE.Vector3();
const tmpCenter = new THREE.Vector3();

const worlds = { dusk: null, snow: null };
let currentKind = "dusk";
let world = null;
let landmarks = [];

function getWorld(kind) {
  if (!worlds[kind]) worlds[kind] = createForbiddenCity(THREE, { renderer, snow: kind === "snow" });
  return worlds[kind];
}

// ── view state / orbit ───────────────────────────────────────────────────────
const view = { target: new THREE.Vector3(0, 8, -70), yaw: 0, pitch: 0.26, dist: 1000, fov: 40 };
let anim = null;
const tour = { on: false, t: 0 };

function orbitFromLook(pos, look, fov) {
  const t = new THREE.Vector3(look[0], look[1], look[2]);
  const p = new THREE.Vector3(pos[0], pos[1], pos[2]);
  const off = p.clone().sub(t);
  const dist = off.length();
  return { target: t, yaw: Math.atan2(off.x, off.z), pitch: Math.asin(Math.max(-1, Math.min(1, off.y / dist))), dist, fov };
}
const PRESETS = PRESET_DEFS.map((p) => ({ ...p, orbit: orbitFromLook(p.pos, p.look, p.fov) }));

function cloneView(v) {
  return { target: v.target.clone(), yaw: v.yaw, pitch: v.pitch, dist: v.dist, fov: v.fov };
}
function copyView(dst, src) {
  dst.target.copy(src.target); dst.yaw = src.yaw; dst.pitch = src.pitch; dst.dist = src.dist; dst.fov = src.fov;
}
function flyTo(next, dur = 1300) {
  tour.on = false;
  anim = { from: cloneView(view), to: cloneView(next), start: performance.now(), dur };
  updateTourButton();
}
function applyViewToCamera() {
  const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
  camera.position.set(
    view.target.x + Math.sin(view.yaw) * cp * view.dist,
    Math.max(1.5, view.target.y + sp * view.dist),
    view.target.z + Math.cos(view.yaw) * cp * view.dist,
  );
  camera.lookAt(view.target);
  if (Math.abs(camera.fov - view.fov) > 0.01) {
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
  }
}
function applyFlight(t) {
  const f = world.sampleFlight(t);
  const dx = f.pos[0] - f.look[0], dy = f.pos[1] - f.look[1], dz = f.pos[2] - f.look[2];
  view.target.set(f.look[0], f.look[1], f.look[2]);
  view.dist = Math.hypot(dx, dy, dz);
  view.yaw = Math.atan2(dx, dz);
  view.pitch = Math.asin(Math.max(-1, Math.min(1, dy / view.dist)));
  view.fov = f.fov;
}

// ── language / UI ────────────────────────────────────────────────────────────
let lang = "zh";
let labelsOn = true;
let selectedId = null;

function t(key) { return STR[lang][key]; }

const presetBar = document.getElementById("presets");
const presetButtons = new Map();
for (const p of PRESETS) {
  const b = document.createElement("button");
  b.dataset.key = p.key;
  b.addEventListener("click", () => {
    flyTo(p.orbit);
    selectedId = null; renderCard();
    setActivePreset(p.key);
  });
  presetBar.appendChild(b);
  presetButtons.set(p.key, b);
}
function setActivePreset(key) {
  for (const [k, b] of presetButtons) b.classList.toggle("active", k === key);
}
function applyLang() {
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  document.title = t("docTitle");
  const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  set("brandTitle", t("brandTitle"));
  set("brandSub", t("brandSub"));
  set("btnDusk", t("dusk"));
  set("btnSnow", t("snow"));
  set("btnTour", tour.on ? t("tourStop") : t("tour"));
  set("btnLabels", t("labels"));
  set("btnLang", t("langBtn"));
  set("btnReset", t("reset"));
  set("hintText", t("hint"));
  set("noteText", t("note"));
  set("loadingText", currentKind === "snow" ? t("loadingSnow") : t("loading"));
  set("cardKicker", t("cardKicker"));
  set("cardGo", t("cardGo"));
  updateVideoLinks();
  for (const p of PRESETS) {
    const b = presetButtons.get(p.key);
    if (b) b.textContent = lang === "zh" ? p.zh : p.en;
  }
  for (const m of markerEls) {
    const label = m.el.querySelector(".tag");
    if (label) label.textContent = lang === "zh" ? m.lm.zh : m.lm.en;
  }
  renderCard();
}

const VIDEO_BASE = "https://video.aiti.pw/";
function syncUrl() {
  try {
    const u = new URL(location.href);
    u.searchParams.set("mode", currentKind);
    u.searchParams.set("lang", lang);
    history.replaceState(null, "", u.pathname + u.search + u.hash);
  } catch { /* ignore */ }
}
function updateVideoLinks() {
  const prefix = lang === "en" ? "en/" : "";
  const slug = currentKind === "snow" ? "forbidden-city-snow" : "forbidden-city-3d";
  const film = document.getElementById("linkFilm");
  const all = document.getElementById("linkAll");
  if (film) { film.href = `${VIDEO_BASE}${prefix}${slug}/`; film.textContent = t("watchFilm"); }
  if (all) { all.href = `${VIDEO_BASE}${prefix}`; all.textContent = t("allVideos"); }
}

// ── landmarks & markers ──────────────────────────────────────────────────────
const markersBox = document.getElementById("markers");
let markerEls = []; // { lm, el, x, y, visible }

function buildLandmarks(base) {
  const list = [];
  const seen = new Set();
  for (const lm of base) {
    const info = LANDMARK_INFO[lm.id];
    list.push({ ...lm, ...(info || {}), zh: info?.zh || lm.zh, en: info?.en || lm.en });
    seen.add(lm.id);
  }
  for (const ex of EXTRA_LANDMARKS) if (!seen.has(ex.id)) list.push(ex);
  return list;
}
function buildMarkers() {
  markersBox.innerHTML = "";
  markerEls = landmarks.map((lm) => {
    const el = document.createElement("div");
    el.className = "marker";
    el.innerHTML = '<span class="dot"></span><span class="tag"></span>';
    el.addEventListener("click", (e) => { e.stopPropagation(); selectLandmark(lm, true); });
    markersBox.appendChild(el);
    return { lm, el, x: 0, y: 0, visible: false };
  });
  applyLang();
}
function selectLandmark(lm, fly) {
  selectedId = lm.id;
  for (const m of markerEls) m.el.classList.toggle("sel", m.lm.id === lm.id);
  renderCard();
  if (fly) {
    const targetY = Math.min(lm.pos[1] * 0.55 + 4, 26);
    flyTo({
      target: new THREE.Vector3(lm.pos[0], targetY, lm.pos[2]),
      yaw: view.yaw, pitch: 0.3, dist: Math.max(130, Math.min(460, lm.r * 2.9 + 60)), fov: 42,
    });
  }
}
const MARKER_PRIORITY = { taihedian: 0, wumen: 1, yuhuayuan: 2, shenwumen: 3, taihemen: 4, qianqinggong: 5, jiaolou: 6 };
function updateMarkers() {
  if (!markerEls.length) return;
  const w = window.innerWidth, h = window.innerHeight;
  const cands = [];
  for (const m of markerEls) {
    if (!labelsOn) { m.el.classList.add("off"); m.visible = false; continue; }
    tmpV.set(m.lm.pos[0], m.lm.pos[1], m.lm.pos[2]);
    const dist = tmpV.distanceTo(camera.position);
    tmpV.applyMatrix4(camera.matrixWorldInverse);
    const inFront = tmpV.z < -1;
    if (!inFront || dist > 1500) { m.el.classList.add("off"); m.visible = false; continue; }
    tmpV.set(m.lm.pos[0], m.lm.pos[1], m.lm.pos[2]).project(camera);
    const x = (tmpV.x * 0.5 + 0.5) * w, y = (-tmpV.y * 0.5 + 0.5) * h;
    if (x < -40 || x > w + 40 || y < -30 || y > h + 30) { m.el.classList.add("off"); m.visible = false; continue; }
    m.x = x; m.y = y; m.dist = dist;
    cands.push(m);
  }
  // simple screen-space declutter: selected + key landmarks first, nearer ones next
  cands.sort((a, b) => {
    const sa = (a.lm.id === selectedId ? -1000 : (MARKER_PRIORITY[a.lm.id] ?? 50)) + a.dist / 4000;
    const sb = (b.lm.id === selectedId ? -1000 : (MARKER_PRIORITY[b.lm.id] ?? 50)) + b.dist / 4000;
    return sa - sb;
  });
  const placed = [];
  const fs = lang === "zh" ? 13 : 7.2;
  const estW = (m) => Math.max(52, (lang === "zh" ? m.lm.zh.length : m.lm.en.length) * fs + 34);
  for (const m of cands) {
    const bw = estW(m) * (m.dist > 700 ? 0.85 : 1), bh = 22;
    const r = { x1: m.x - bw / 2 - 3, x2: m.x + bw / 2 + 3, y1: m.y - bh / 2 - 2, y2: m.y + bh / 2 + 2 };
    const hit = placed.some((p) => !(r.x2 < p.x1 || r.x1 > p.x2 || r.y2 < p.y1 || r.y1 > p.y2));
    if (hit && m.lm.id !== selectedId) {
      m.visible = false; m.el.classList.add("off");
      continue;
    }
    m.visible = true;
    placed.push(r);
    m.el.classList.remove("off");
    const scale = m.dist > 700 ? 0.85 : 1;
    m.cx = (r.x1 + r.x2) / 2; m.cy = m.y;
    m.el.style.transform = `translate(-50%, -50%) translate(${m.cx.toFixed(1)}px, ${m.y.toFixed(1)}px) scale(${scale})`;
  }
}

const card = document.getElementById("card");
function renderCard() {
  const lm = landmarks.find((l) => l.id === selectedId);
  if (!lm) { card.classList.add("hidden"); return; }
  document.getElementById("cardTitle").textContent = lang === "zh" ? lm.zh : lm.en;
  document.getElementById("cardTitleEn").textContent = lang === "zh" ? lm.en : lm.zh;
  document.getElementById("cardDesc").textContent = lang === "zh" ? (lm.descZh || "") : (lm.descEn || "");
  card.classList.remove("hidden");
}
document.getElementById("cardClose").addEventListener("click", () => {
  selectedId = null;
  for (const m of markerEls) m.el.classList.remove("sel");
  renderCard();
});
document.getElementById("cardGo").addEventListener("click", () => {
  const lm = landmarks.find((l) => l.id === selectedId);
  if (lm) selectLandmark(lm, true);
});

// ── pointer orbit / pan / zoom ───────────────────────────────────────────────
const pointers = new Map();
let drag = null;
let downInfo = null;

function cancelMotion() {
  anim = null;
  if (tour.on) { tour.on = false; updateTourButton(); }
}
function panBy(dx, dy) {
  const right = new THREE.Vector3(Math.cos(view.yaw), 0, -Math.sin(view.yaw));
  const fwd = new THREE.Vector3(-Math.sin(view.yaw), 0, -Math.cos(view.yaw));
  const k = view.dist * 0.0012;
  view.target.addScaledVector(right, -dx * k);
  view.target.addScaledVector(fwd, dy * k);
  view.target.y = Math.max(0, Math.min(80, view.target.y));
}
function rotateBy(dx, dy) {
  view.yaw -= dx * 0.005;
  view.pitch = Math.max(0.035, Math.min(1.45, view.pitch + dy * 0.004));
}
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointerdown", (e) => {
  if (e.button === 0 || e.button === 2) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cancelMotion();
    drag = { button: e.button, shift: e.shiftKey || e.ctrlKey || e.metaKey };
    downInfo = { x: e.clientX, y: e.clientY, moved: 0, button: e.button };
    canvas.classList.add("dragging");
    setActivePreset(null);
  }
});
canvas.addEventListener("pointermove", (e) => {
  const p = pointers.get(e.pointerId);
  if (!p || !drag) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (downInfo) downInfo.moved += Math.abs(dx) + Math.abs(dy);
  if (pointers.size >= 2) {
    // pinch zoom from the two active pointers
    const pts = [...pointers.values()];
    const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (canvas._pinch && d > 0) view.dist = Math.max(18, Math.min(1900, view.dist * (canvas._pinch / d)));
    canvas._pinch = d;
    return;
  }
  if (drag.button === 2 || drag.shift) panBy(dx, dy);
  else rotateBy(dx, dy);
});
function endPointer(e) {
  if (pointers.has(e.pointerId)) pointers.delete(e.pointerId);
  if (pointers.size === 0) {
    canvas._pinch = 0;
    canvas.classList.remove("dragging");
    if (downInfo && downInfo.button === 0 && downInfo.moved < 8) handleCanvasClick(e.clientX, e.clientY);
    drag = null; downInfo = null;
  } else if (pointers.size === 1) {
    const rest = [...pointers.entries()][0];
    drag = { button: 0, shift: false };
    downInfo = null;
    void rest;
  }
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  cancelMotion();
  setActivePreset(null);
  view.dist = Math.max(18, Math.min(1900, view.dist * Math.exp(e.deltaY * 0.0011)));
}, { passive: false });

function handleCanvasClick(cx, cy) {
  let best = null, bestD = 30;
  for (const m of markerEls) {
    if (!m.visible) continue;
    const d = Math.hypot((m.cx ?? m.x) - cx, (m.cy ?? m.y) - cy);
    if (d < bestD) { bestD = d; best = m; }
  }
  if (best) selectLandmark(best.lm, true);
}

// ── tor / mode buttons ───────────────────────────────────────────────────────
const btnTour = document.getElementById("btnTour");
function updateTourButton() {
  btnTour.textContent = tour.on ? t("tourStop") : t("tour");
  btnTour.classList.toggle("active", tour.on);
}
btnTour.addEventListener("click", () => {
  tour.on = !tour.on;
  if (tour.on) {
    anim = null; tour.t = 0;
    selectedId = null; renderCard(); setActivePreset(null);
  }
  updateTourButton();
});
const btnLabels = document.getElementById("btnLabels");
btnLabels.addEventListener("click", () => {
  labelsOn = !labelsOn;
  btnLabels.classList.toggle("active", labelsOn);
});
document.getElementById("btnLang").addEventListener("click", () => {
  lang = lang === "zh" ? "en" : "zh";
  applyLang();
  syncUrl();
});
document.getElementById("btnReset").addEventListener("click", () => {
  selectedId = null;
  for (const m of markerEls) m.el.classList.remove("sel");
  renderCard();
  setActivePreset("overview");
  flyTo(PRESETS[0].orbit, 1500);
});

const loadingEl = document.getElementById("loading");
const btnDusk = document.getElementById("btnDusk");
const btnSnow = document.getElementById("btnSnow");
async function setMode(kind) {
  if (kind === currentKind) return;
  if (!worlds[kind]) {
    loadingEl.querySelector("#loadingText").textContent = t(kind === "snow" ? "loadingSnow" : "loading");
    loadingEl.classList.remove("hide");
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const w = getWorld(kind);
    if (!w) return;
  }
  currentKind = kind;
  world = worlds[kind];
  renderer.toneMappingExposure = kind === "snow" ? 1.04 : 1.08;
  btnDusk.classList.toggle("active", kind === "dusk");
  btnSnow.classList.toggle("active", kind === "snow");
  updateVideoLinks();
  syncUrl();
  loadingEl.classList.add("hide");
}
btnDusk.addEventListener("click", () => { void setMode("dusk"); });
btnSnow.addEventListener("click", () => { void setMode("snow"); });

// ── resize / main loop ───────────────────────────────────────────────────────
function onResize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", onResize);

let elapsed = 0;
let last = performance.now();
let renderedFrames = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  elapsed += dt;

  if (tour.on) {
    tour.t = (tour.t + dt) % 32;
    applyFlight(tour.t);
  } else if (anim) {
    const k = Math.min(1, (now - anim.start) / anim.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const from = anim.from, to = anim.to;
    let dyaw = to.yaw - from.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    view.target.lerpVectors(from.target, to.target, e);
    view.yaw = from.yaw + dyaw * e;
    view.pitch = from.pitch + (to.pitch - from.pitch) * e;
    view.dist = from.dist + (to.dist - from.dist) * e;
    view.fov = from.fov + (to.fov - from.fov) * e;
    if (k >= 1) anim = null;
  }

  applyViewToCamera();
  camera.updateMatrixWorld();

  const half = Math.max(95, Math.min(520, view.dist * 1.05));
  tmpCenter.set(view.target.x, 10, view.target.z);
  world.updateShadow(tmpCenter, half);
  if (currentKind === "snow") world.updateSnow(elapsed, camera.position);

  updateMarkers();
  renderer.render(world.scene, camera);

  renderedFrames++;
  if (renderedFrames === 2) loadingEl.classList.add("hide");
  requestAnimationFrame(frame);
}

// ── boot ─────────────────────────────────────────────────────────────────────
{
  const params = new URLSearchParams(location.search);
  const qLang = params.get("lang");
  const qMode = params.get("mode");
  if (qLang === "zh" || qLang === "en") lang = qLang;
  if (qMode === "dusk" || qMode === "snow") currentKind = qMode;
  if (lang === "en") document.getElementById("loadingText").textContent = STR.en.loading;
  renderer.toneMappingExposure = currentKind === "snow" ? 1.04 : 1.08;
  btnDusk.classList.toggle("active", currentKind === "dusk");
  btnSnow.classList.toggle("active", currentKind === "snow");
}
world = getWorld(currentKind);
landmarks = buildLandmarks(world.landmarks);
buildMarkers();
copyView(view, PRESETS[0].orbit);
applyLang();
updateTourButton();
setActivePreset("overview");
requestAnimationFrame(frame);
