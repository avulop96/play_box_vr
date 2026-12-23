import { StorageManager } from './storage.js';
import { VRRenderer } from './renderer.js';
import { SensorEngine } from './sensor.js';

const $ = (id) => document.getElementById(id);
const db = new StorageManager();
const sensor = new SensorEngine();
const video = $('video');
let renderer = null;
let active = null;
let objectURL = null;
let hudTimer = null;
let drag = null;
let seeking = false;
let frameErrorShown = false;

const defaults = {
  ipd: 0, zoom: 1, offsetX: 0, offsetY: 0, fov: 90,
  distortion: 0, k2: 0, vignette: 0, lensMask: true,
  eyeSwap: false, sensitivity: 1, invertX: false, invertY: false
};
const params = {
  ipd: 'ipdOut', zoom: 'zoomOut', offsetX: 'xOut', offsetY: 'yOut',
  fov: 'fovOut', distortion: 'distOut', k2: 'k2Out',
  vignette: 'vigOut', sensitivity: 'sensOut'
};

function say(message) { $('status').textContent = message; }
function fmt(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const value = Math.floor(seconds);
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}
function isVideo(item = active) { return !!item?.type?.startsWith('video/'); }
function syncLoopButton() {
  $('loopBtn').setAttribute('aria-pressed', String(video.loop));
  $('loopBtn').setAttribute('aria-label', `Lặp lại video: ${video.loop ? 'bật' : 'tắt'}`);
  $('loopBtn').title = video.loop ? 'Tắt lặp lại video' : 'Bật lặp lại video';
}
function syncPlaybackUI() {
  const playable = isVideo() && !video.error;
  $('playBtn').disabled = !playable;
  $('replayBtn').disabled = !isVideo();
  $('loopBtn').disabled = !isVideo();
  if (!isVideo()) {
    $('playBtn').textContent = '▧';
    $('playBtn').setAttribute('aria-label', 'Ảnh tĩnh');
    return;
  }
  if (video.ended) {
    $('playBtn').textContent = '▶';
    $('playBtn').setAttribute('aria-label', 'Phát lại');
  } else if (video.paused) {
    $('playBtn').textContent = '▶';
    $('playBtn').setAttribute('aria-label', 'Tiếp tục phát');
  } else {
    $('playBtn').textContent = 'Ⅱ';
    $('playBtn').setAttribute('aria-label', 'Tạm dừng');
  }
}
function syncRenderer() {
  if (!renderer) return;
  const s = renderer.settings;
  s.mode = $('mode').value === '180' ? 2 : $('mode').value === '360' ? 1 : 0;
  s.layoutMode = $('layout').value === 'mono' ? 0 : $('layout').value === 'sbs' ? 1 : 2;
  s.zoom = Number($('zoom').value);
  s.offset = [Number($('offsetX').value), Number($('offsetY').value)];
  s.fov = Number($('fov').value);
  s.k1 = Number($('distortion').value);
  s.k2 = Number($('k2').value);
  s.vignette = Number($('vignette').value);
  s.stereoOffset = Number($('ipd').value);
  s.lensMask = $('lensMask').checked ? 1 : 0;
  s.eyeSwap = $('eyeSwap').checked ? 1 : 0;
}
function output(key) {
  const target = $(params[key]);
  if (!target) return;
  const value = $(key).value;
  target.textContent = key === 'fov' ? `${value}°`
    : key === 'zoom' || key === 'sensitivity' ? Number(value).toFixed(2)
    : key === 'ipd' ? `${(Number(value) * 100).toFixed(1)}%` : value;
}
async function settingsLoad() {
  const saved = await db.getSetting('calibration');
  const values = { ...defaults, ...(saved || {}) };
  for (const [key, value] of Object.entries(values)) {
    const element = $(key);
    if (!element) continue;
    if (element.type === 'checkbox') element.checked = !!value;
    else element.value = value;
    output(key);
  }
  syncRenderer();
  sensor.sensitivity = Number(values.sensitivity);
  sensor.invertX = !!values.invertX;
  sensor.invertY = !!values.invertY;
}
function readSettings() {
  const result = {};
  for (const key of Object.keys(defaults)) {
    const element = $(key);
    result[key] = element.type === 'checkbox' ? element.checked : Number(element.value);
  }
  return result;
}

async function renderLibrary() {
  const list = await db.list();
  $('mediaList').replaceChildren();
  if (!list.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'Chưa có nội dung. Hãy chọn ảnh hoặc video từ thiết bị.';
    $('mediaList').append(empty);
    return;
  }
  for (const item of list) {
    const row = document.createElement('div'); row.className = 'media-item';
    const thumb = document.createElement('div'); thumb.className = 'media-thumb';
    thumb.textContent = item.type.startsWith('video/') ? '▶' : '▧';
    thumb.style.display = 'grid'; thumb.style.placeItems = 'center';
    const meta = document.createElement('div'); meta.className = 'media-meta';
    const name = document.createElement('b');
    name.textContent = item.name.length > 12 ? `${item.name.slice(0, 11)}…` : item.name;
    name.title = item.name;
    const sub = document.createElement('small');
    sub.textContent = `${item.type.startsWith('video/') ? 'VIDEO' : 'IMAGE'} · ${(item.size / 1048576).toFixed(1)} MB`;
    meta.append(name, sub);
    const actions = document.createElement('div'); actions.className = 'media-actions';
    const open = document.createElement('button'); open.textContent = 'Play'; open.className = 'play-file';
    open.setAttribute('aria-label', `Play ${item.name}`);
    open.addEventListener('click', () => openItem(item.id));
    const del = document.createElement('button'); del.textContent = 'Delete'; del.className = 'delete-file';
    del.setAttribute('aria-label', `Delete ${item.name}`);
    del.addEventListener('click', async () => {
      if (!confirm(`Xóa "${item.name}" khỏi thư viện?`)) return;
      await db.remove(item.id);
      if (active?.id === item.id) closeViewer();
      await renderLibrary();
    });
    actions.append(open, del); row.append(thumb, meta, actions); $('mediaList').append(row);
  }
}

function releaseCurrentSource() {
  video.pause();
  video.removeAttribute('src');
  video.load();
  $('imageSource').removeAttribute('src');
  if (objectURL) URL.revokeObjectURL(objectURL);
  objectURL = null;
  if (renderer) renderer.clearSource();
}

async function openItem(id) {
  const item = await db.get(id);
  if (!item) { say('Không tìm thấy tệp trong thư viện.'); return; }
  releaseCurrentSource();
  active = item;
  objectURL = URL.createObjectURL(item.blob);
  $('home').classList.add('hidden');
  $('settings').classList.add('hidden');
  $('viewer').classList.remove('hidden');
  $('mediaTitle').textContent = item.name;
  $('mode').value = 'cinema';
  $('layout').value = 'mono';
  $('viewer').classList.remove('vr-active');
  $('seek').value = '0'; $('currentTime').textContent = '00:00'; $('duration').textContent = '00:00';
  $('muteBtn').disabled = !isVideo(item);

  if (isVideo(item)) {
    video.loop = $('loopBtn').getAttribute('aria-pressed') === 'true';
    syncLoopButton();
    video.muted = true;
    $('muteBtn').textContent = '◖×';
    video.src = objectURL;
    video.load();
    renderer.setSource(video);
    syncPlaybackUI();
    try {
      await video.play();
      say('');
    } catch (error) {
      // Browser autoplay policies vary. The UI reflects the actual paused state.
      say('Nhấn Play để bắt đầu video.');
    }
    syncPlaybackUI();
  } else {
    const image = $('imageSource');
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Không thể đọc ảnh này.'));
      image.src = objectURL;
    }).catch(error => { say(error.message); closeViewer(); });
    if (!active || active.id !== item.id) return;
    renderer.setSource(image);
    syncPlaybackUI();
  }
  syncRenderer();
  showHud();
}

function closeViewer() {
  sensor.disable();
  $('sensorBtn').textContent = '◎ Sensor';
  $('viewer').classList.add('hidden');
  $('home').classList.remove('hidden');
  releaseCurrentSource();
  active = null;
  syncPlaybackUI();
}
function showHud() {
  const hud = $('hud'); hud.classList.remove('inactive'); $('showHud').classList.add('hidden');
  clearTimeout(hudTimer);
  hudTimer = setTimeout(() => {
    if (!$('viewer').classList.contains('hidden')) {
      hud.classList.add('inactive'); $('showHud').classList.remove('hidden');
    }
  }, 4500);
}

$('filePicker').addEventListener('change', async event => {
  for (const file of event.target.files) {
    if (!/^(image\/(jpeg|png|webp)|video\/(mp4|webm))$/.test(file.type)) {
      alert(`Định dạng chưa hỗ trợ: ${file.name}`); continue;
    }
    if (file.size > 2 * 1024 ** 3) { alert('Tệp lớn hơn giới hạn 2 GB của ứng dụng.'); continue; }
    try {
      await db.put({ id: crypto.randomUUID(), name: file.name, type: file.type, size: file.size,
        addedAt: Date.now(), blob: file, favorite: false });
    } catch (error) { alert('Không thể lưu tệp vào bộ nhớ trình duyệt. Có thể thiết bị đã hết dung lượng.'); }
  }
  event.target.value = '';
  await renderLibrary();
});

$('backBtn').onclick = closeViewer;
$('showHud').onclick = showHud;
$('viewer').addEventListener('click', event => { if (event.target === $('vrCanvas')) showHud(); });
$('playBtn').onclick = async () => {
  if (!isVideo()) return;
  try {
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      await video.play();
    } else video.pause();
  } catch (error) { say('Không thể phát video. Hãy kiểm tra định dạng hoặc thử lại.'); }
  syncPlaybackUI(); showHud();
};
$('replayBtn').onclick = async () => {
  if (!isVideo()) return;
  try {
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Video chưa tải xong.')), 10000);
        video.addEventListener('loadedmetadata', () => { clearTimeout(timer); resolve(); }, { once: true });
        video.addEventListener('error', () => { clearTimeout(timer); reject(new Error('Không đọc được video.')); }, { once: true });
      });
    }
    video.currentTime = 0;
    await video.play();
    say('');
  } catch (error) { say(error.message || 'Không thể phát lại video.'); }
  syncPlaybackUI(); showHud();
};
$('loopBtn').onclick = () => {
  if (!isVideo()) return;
  video.loop = !video.loop;
  syncLoopButton();
  showHud();
};
video.addEventListener('play', syncPlaybackUI);
video.addEventListener('pause', syncPlaybackUI);
video.addEventListener('ended', syncPlaybackUI);
video.addEventListener('loadedmetadata', () => {
  $('duration').textContent = fmt(video.duration);
  $('seek').value = '0';
  if (renderer) renderer.setSource(video);
});
video.addEventListener('timeupdate', () => {
  if (!Number.isFinite(video.duration) || video.duration <= 0) return;
  if (!seeking) $('seek').value = String(Math.round(video.currentTime / video.duration * 1000));
  $('currentTime').textContent = fmt(video.currentTime);
  $('duration').textContent = fmt(video.duration);
});
video.addEventListener('error', () => {
  if (active && isVideo()) say(`Không thể phát video (mã lỗi ${video.error?.code ?? 'không rõ'}).`);
  syncPlaybackUI();
});
$('seek').addEventListener('input', () => {
  seeking = true;
  if (Number.isFinite(video.duration) && video.duration > 0) {
    const target = Number($('seek').value) / 1000 * video.duration;
    $('currentTime').textContent = fmt(target);
  }
});
$('seek').addEventListener('change', () => {
  if (Number.isFinite(video.duration) && video.duration > 0 && video.readyState >= HTMLMediaElement.HAVE_METADATA) {
    try { video.currentTime = Number($('seek').value) / 1000 * video.duration; } catch (error) { say('Không thể tua tại thời điểm này.'); }
  }
  seeking = false;
});
$('muteBtn').onclick = () => {
  video.muted = !video.muted;
  $('muteBtn').textContent = video.muted ? '◖×' : '◖))';
  $('muteBtn').setAttribute('aria-label', video.muted ? 'Bật âm thanh' : 'Tắt âm thanh');
};
$('mode').onchange = () => {
  if ($('mode').value === 'sbs') $('layout').value = 'sbs';
  syncRenderer(); $('viewer').classList.toggle('vr-active', $('mode').value !== 'cinema'); showHud();
};
$('layout').onchange = () => { syncRenderer(); showHud(); };
$('sensorBtn').onclick = async () => {
  try {
    if (sensor.active) { sensor.disable(); $('sensorBtn').textContent = '◎ Sensor'; }
    else { await sensor.enable(); $('sensorBtn').textContent = '◎ Sensor ON'; }
    showHud();
  } catch (error) { alert(error.message); }
};
$('recenterBtn').onclick = () => { sensor.recenter(); showHud(); };
$('fitBtn').onclick = async () => {
  try {
    if (!document.fullscreenElement) await $('viewer').requestFullscreen();
    else await document.exitFullscreen();
  } catch (error) { say('Toàn màn hình không khả dụng trên trình duyệt này.'); }
};
$('settingsBtn').onclick = () => { $('home').classList.add('hidden'); $('settings').classList.remove('hidden'); };
$('closeSettings').onclick = () => { $('settings').classList.add('hidden'); $('home').classList.remove('hidden'); };
$('resetSettings').onclick = async () => {
  for (const [key, value] of Object.entries(defaults)) {
    $(key).type === 'checkbox' ? $(key).checked = value : $(key).value = value;
    output(key);
  }
  await db.setSetting('calibration', defaults); syncRenderer();
};
$('saveSettings').onclick = async () => {
  const values = readSettings(); await db.setSetting('calibration', values);
  sensor.sensitivity = values.sensitivity; sensor.invertX = values.invertX; sensor.invertY = values.invertY;
  syncRenderer(); say('Đã lưu cấu hình.');
};
for (const key of Object.keys(params)) $(key).addEventListener('input', () => { output(key); syncRenderer(); });
$('clearLibrary').onclick = async () => {
  if (confirm('Xóa toàn bộ nội dung đã lưu trong thư viện?')) {
    if (active) closeViewer();
    await db.clear(); await renderLibrary();
  }
};
document.querySelectorAll('[data-mode]').forEach(button => button.onclick = () => {
  if (active) {
    $('mode').value = button.dataset.mode;
    if (button.dataset.mode === 'sbs') $('layout').value = 'sbs';
    syncRenderer(); $('viewer').classList.toggle('vr-active', button.dataset.mode !== 'cinema');
  } else $('filePicker').click();
});
function pointerStart(event) {
  if (!$('viewer').classList.contains('hidden') && !sensor.active) {
    drag = { x: event.clientX, y: event.clientY, yaw: sensor.smooth.yaw, pitch: sensor.smooth.pitch };
    $('vrCanvas').setPointerCapture(event.pointerId);
  }
}
function pointerMove(event) {
  if (!drag) return;
  sensor.smooth.yaw = drag.yaw + (event.clientX - drag.x) * .005;
  sensor.smooth.pitch = Math.max(-1.5, Math.min(1.5, drag.pitch + (event.clientY - drag.y) * .005));
}
function pointerEnd() { drag = null; }
$('vrCanvas').addEventListener('pointerdown', pointerStart);
$('vrCanvas').addEventListener('pointermove', pointerMove);
$('vrCanvas').addEventListener('pointerup', pointerEnd);
$('vrCanvas').addEventListener('pointercancel', pointerEnd);

function frame() {
  if (renderer && !$('viewer').classList.contains('hidden')) {
    try { renderer.render(sensor.update()); }
    catch (error) { if (!frameErrorShown) { frameErrorShown = true; say('Lỗi dựng hình WebGL. Hãy tải lại trang.'); } }
  }
  requestAnimationFrame(frame);
}

try { renderer = new VRRenderer($('vrCanvas')); }
catch (error) { say('WEBGL ERROR'); console.error(error); }
await db.open();
await settingsLoad();
await renderLibrary();
syncLoopButton();
syncPlaybackUI();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => say('PWA UNAVAILABLE')));
}
window.addEventListener('beforeunload', () => { releaseCurrentSource(); sensor.disable(); });
