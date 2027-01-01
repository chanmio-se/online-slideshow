const stage = document.getElementById('stage');
const stageBackground = document.getElementById('stageBackground');
const empty = document.getElementById('empty');
const topbar = document.getElementById('topbar');
const controls = document.getElementById('controls');
const counter = document.getElementById('counter');
const seekbar = document.getElementById('seekbar');
const seekCurrent = document.getElementById('seekCurrent');
const seekFill = document.getElementById('seekFill');
const loading = document.getElementById('loading');
const loadingProgress = document.getElementById('loadingProgress');
const loadingText = document.getElementById('loadingText');

const fileInput = document.getElementById('fileInput');
const folderInput = document.getElementById('folderInput');

const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const playPauseBtn = document.getElementById('playPauseBtn');

const settingsPanel = document.getElementById('settings');
const backdrop = document.getElementById('backdrop');
const openSettingsBtn = document.getElementById('openSettings');
const closeSettingsBtn = document.getElementById('closeSettings');
const fullscreenBtn = document.getElementById('fullscreenBtn');

const fitModeGroup = document.getElementById('fitModeGroup');
const durationRange = document.getElementById('durationRange');
const durationVal = document.getElementById('durationVal');
const portraitGroup = document.getElementById('portraitGroup');
const transitionSelect = document.getElementById('transitionSelect');
const shuffleCheck = document.getElementById('shuffleCheck');
const videoMuteCheck = document.getElementById('videoMuteCheck');
const loopCheck = document.getElementById('loopCheck');
const motionCheck = document.getElementById('motionCheck');
const clearBtn = document.getElementById('clearBtn');
const reloadBtn = document.getElementById('reloadBtn');

const TRANSITIONS = ['fade', 'slide', 'zoom', 'flip', 'blur'];
const langSelect = document.getElementById('langSelect');

const SETTINGS_STORAGE_KEY = 'online-slideshow-settings';

const state = {
  items: [],      // { url, type: 'image'|'video', name, modifiedAt, isPortrait }
  slides: [],     // array of arrays of items
  index: 0,
  playing: true,
  timer: null,
  uiVisible: true,
  fitMode: 'contain',
  margin: 16,
  duration: 5,
  portraitCount: 1,
  transition: 'random',
  shuffle: false,
  videoMute: false,
  loop: true,
  motion: true,
  lang: null,
  ended: false
};

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || '{}');
    if (['contain', 'cover'].includes(saved.fitMode)) state.fitMode = saved.fitMode;
    if (Number.isFinite(saved.duration) && saved.duration >= 1 && saved.duration <= 30) state.duration = saved.duration;
    if ([1, 2, 3].includes(saved.portraitCount)) state.portraitCount = saved.portraitCount;
    if (['random', ...TRANSITIONS].includes(saved.transition)) state.transition = saved.transition;
    if (typeof saved.shuffle === 'boolean') state.shuffle = saved.shuffle;
    if (typeof saved.videoMute === 'boolean') state.videoMute = saved.videoMute;
    if (LANGS.includes(saved.lang)) state.lang = saved.lang;
    if (typeof saved.loop === 'boolean') state.loop = saved.loop;
    if (typeof saved.motion === 'boolean') state.motion = saved.motion;
  } catch {
    try {
      localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Continue with defaults when local storage is unavailable.
    }
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({
      fitMode: state.fitMode,
      duration: state.duration,
      portraitCount: state.portraitCount,
      transition: state.transition,
      shuffle: state.shuffle,
      videoMute: state.videoMute,
      loop: state.loop,
      motion: state.motion,
      lang: state.lang
    }));
  } catch {
    // Settings remain available for the current page even if storage is unavailable.
  }
}

function updatePlayLabel() {
  playPauseBtn.textContent = state.playing ? t('pause') : t('play');
  stage.classList.toggle('paused', !state.playing);
}

function updateCounter_i18n() {
  if (state.ended) counter.textContent = t('ended');
}

function setLang(lang) {
  currentLang = lang;
  applyI18n();
  updatePlayLabel();
  updateFullscreenButton();
  durationVal.textContent = t('seconds', { n: state.duration });
  langSelect.value = lang;
  const endEl = stage.querySelector('.end-slide');
  if (endEl) {
    endEl.querySelector('p').textContent = t('endTitle');
    endEl.querySelector('button').textContent = t('replay');
  }
  updateCounter_i18n();
}

function syncSettingsUI() {
  fitModeGroup.querySelectorAll('button').forEach(button => {
    button.classList.toggle('active', button.dataset.value === state.fitMode);
  });
  durationRange.value = state.duration;
  durationVal.textContent = t('seconds', { n: state.duration });
  portraitGroup.querySelectorAll('button').forEach(button => {
    button.classList.toggle('active', Number(button.dataset.value) === state.portraitCount);
  });
  transitionSelect.value = state.transition;
  shuffleCheck.checked = state.shuffle;
  videoMuteCheck.checked = state.videoMute;
  loopCheck.checked = state.loop;
  motionCheck.checked = state.motion;
  langSelect.value = currentLang;
}

function applyVisualVars() {
  document.documentElement.style.setProperty('--fit-mode', state.fitMode);
  document.documentElement.dataset.fit = state.fitMode;
  const pad = state.fitMode === 'contain' ? state.margin : 0;
  document.documentElement.style.setProperty('--slide-padding', `${pad}px`);
}

function detectImageOrientation(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth < img.naturalHeight);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

function buildSlides() {
  let list = [...state.items].sort((a, b) =>
    a.modifiedAt - b.modifiedAt || a.name.localeCompare(b.name, 'ja')
  );
  if (state.shuffle) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }

  const slides = [];
  const maxPortrait = state.portraitCount;
  let i = 0;

  while (i < list.length) {
    const current = list[i];
    if (maxPortrait > 1 && current.type === 'image' && current.isPortrait) {
      const group = [current];
      i++;
      while (
        group.length < maxPortrait &&
        i < list.length &&
        list[i].type === 'image' &&
        list[i].isPortrait
      ) {
        group.push(list[i]);
        i++;
      }
      slides.push(group);
    } else {
      slides.push([current]);
      i++;
    }
  }

  state.slides = slides;
  if (state.index >= state.slides.length) {
    state.index = 0;
  }
}

const yieldToBrowser = () => new Promise(resolve => setTimeout(resolve, 0));

function getItemUrl(item) {
  if (!item.url) item.url = URL.createObjectURL(item.file);
  return item.url;
}

async function prepareMissingImageOrientations() {
  const pending = state.items.filter(item => item.type === 'image' && !item.orientationReady);
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < pending.length) {
      const item = pending[nextIndex++];
      item.isPortrait = await detectImageOrientation(getItemUrl(item));
      item.orientationReady = true;
      await yieldToBrowser();
    }
  };
  await Promise.all(Array.from({ length: Math.min(1, pending.length) }, worker));
}

async function handleFiles(fileList) {
  const fileCount = fileList?.length || 0;
  if (fileCount === 0) return;

  const wasEmpty = state.items.length === 0;
  const added = [];
  loadingProgress.max = fileCount;
  loadingProgress.value = 0;
  loadingText.textContent = `0 / ${fileCount}`;
  loading.classList.add('open');

  for (let index = 0; index < fileCount; index++) {
    const file = fileList[index];
    const type = file.type.startsWith('video/') ? 'video' : 'image';
    if (file.type.startsWith('image/') || file.type.startsWith('video/')) {
      added.push({
        file,
        url: null,
        type,
        name: file.name,
        modifiedAt: file.lastModified,
        isPortrait: false,
        orientationReady: type === 'video'
      });
    }
    if (index % 25 === 24 || index === fileCount - 1) {
      loadingProgress.value = index + 1;
      loadingText.textContent = `${index + 1} / ${fileCount}`;
    }
    if (index % 100 === 99) await yieldToBrowser();
  }

  if (added.length === 0) {
    loading.classList.remove('open');
    return;
  }

  state.items = state.items.concat(added);
  buildSlides();
  loading.classList.remove('open');

  empty.classList.add('hidden');
  topbar.classList.remove('hidden');
  controls.classList.remove('hidden');

  if (wasEmpty) {
    state.index = 0;
    state.playing = true;
    updatePlayLabel();
    renderSlide(state.index, true);
  } else {
    updateCounter();
  }

  if (state.portraitCount > 1) {
    setTimeout(async () => {
      await prepareMissingImageOrientations();
      buildSlides();
      renderSlide(state.index, true);
    }, 1000);
  }
}

// 写真の経過時間（ms）。タイマーの張り直しに合わせてリセットする
let photoElapsed = 0;
let lastTick = 0;

function updateSeekbar(now) {
  requestAnimationFrame(updateSeekbar);
  const n = state.slides.length;
  const video = stage.querySelector('.slide.active video');
  if (n > 0 && lastTick && state.playing && !state.ended && !video) {
    photoElapsed += now - lastTick;
  }
  lastTick = now;
  seekbar.classList.toggle('active', n > 0);
  if (n === 0) return;

  let frac = 0;
  if (state.ended) {
    frac = 1;
  } else if (video) {
    frac = video.duration > 0 ? video.currentTime / video.duration : 0;
  } else {
    frac = Math.min(1, photoElapsed / (state.duration * 1000));
  }
  const pos = state.ended ? n : state.index + Math.max(0, Math.min(1, frac));
  seekFill.style.width = `${(pos / n) * 100}%`;
  seekCurrent.style.left = `${(state.ended ? 1 : state.index / n) * 100}%`;
  seekCurrent.style.width = state.ended ? '0' : `${100 / n}%`;
}

function clearTimer() {
  if (state.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }
}

function updateCounter() {
  counter.textContent = state.slides.length
    ? `${state.index + 1} / ${state.slides.length}`
    : '0 / 0';
}

function pickTransition() {
  if (state.transition === 'random') {
    return TRANSITIONS[Math.floor(Math.random() * TRANSITIONS.length)];
  }
  return state.transition;
}

// 次の数スライド内の動画を先読みして、表示時の再生開始を早める
const preloadedVideos = new Map();
function preloadUpcomingVideos(idx) {
  const keep = new Set();
  const n = state.slides.length;
  for (let i = 1; i <= 3 && i < n; i++) {
    state.slides[(idx + i) % n].forEach((item) => {
      if (item.type !== 'video') return;
      const url = getItemUrl(item);
      keep.add(url);
      if (preloadedVideos.has(url)) return;
      const pv = document.createElement('video');
      pv.preload = 'auto';
      pv.muted = true;
      pv.playsInline = true;
      pv.src = url;
      pv.load();
      preloadedVideos.set(url, pv);
    });
  }
  for (const [url, pv] of preloadedVideos) {
    if (!keep.has(url)) {
      pv.removeAttribute('src');
      pv.load();
      preloadedVideos.delete(url);
    }
  }
}

// 画像を画面サイズに縮小したcanvasとして先読みする。
// 元画像をそのまま表示すると、大きな写真のデコードが遷移に間に合わず黒く表示されるため。
const scaledCache = new Map();
const canDownscale = typeof createImageBitmap === 'function';

async function buildScaledCanvas(item) {
  const bitmap = await createImageBitmap(item.file);
  try {
    const maxSide = Math.min(2560, Math.max(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2));
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bitmap.close();
  }
}

// 先読みは1枚ずつ順番に処理し、メインスレッドを占有してタップ反応が鈍くなるのを防ぐ
let preloadChain = Promise.resolve();

function getScaledCanvas(item, urgent = true) {
  const url = getItemUrl(item);
  if (!scaledCache.has(url)) {
    let job;
    if (urgent) {
      job = buildScaledCanvas(item);
    } else {
      job = preloadChain.then(() => new Promise(resolve => setTimeout(resolve, 0)))
        .then(() => buildScaledCanvas(item));
      preloadChain = job.catch(() => {});
    }
    scaledCache.set(url, job.catch(() => null));
  }
  return scaledCache.get(url);
}

function preloadNearbyImages(idx) {
  if (!canDownscale) return;
  const keep = new Set();
  const n = state.slides.length;
  for (const d of [0, 1, 2, -1]) {
    if (Math.abs(d) >= n && d !== 0) continue;
    state.slides[(idx + d + n) % n].forEach((item) => {
      if (item.type !== 'image') return;
      keep.add(getItemUrl(item));
      getScaledCanvas(item, false);
    });
  }
  for (const url of scaledCache.keys()) {
    if (!keep.has(url)) scaledCache.delete(url);
  }
}

// 縮小canvasが用意できれば差し替え、できなければ<img>でデコード完了を待つ
async function prepareImage(item, img) {
  const cached = canDownscale ? await getScaledCanvas(item) : null;
  if (cached) {
    const canvas = document.createElement('canvas');
    canvas.className = img.className || 'media-item';
    canvas.style.cssText = img.style.cssText;
    canvas.width = cached.width;
    canvas.height = cached.height;
    canvas.getContext('2d').drawImage(cached, 0, 0);
    img.replaceWith(canvas);
    return;
  }
  img.src = getItemUrl(item);
  await img.decode().catch(() => {});
}

let renderToken = 0;

function updateStageBackground(group, immediate = false) {
  const item = group[0];
  if (!item) return;

  const oldMedia = Array.from(stageBackground.children);
  const media = document.createElement(item.type === 'video' ? 'video' : 'img');
  media.className = 'stage-background-media';
  media.setAttribute('aria-hidden', 'true');
  media.src = getItemUrl(item);

  if (item.type === 'video') {
    media.autoplay = true;
    media.loop = true;
    media.muted = true;
    media.playsInline = true;
    media.setAttribute('playsinline', '');
  }

  stageBackground.appendChild(media);
  requestAnimationFrame(() => {
    media.classList.add('active');
    oldMedia.forEach((old) => old.classList.remove('active'));
  });
  setTimeout(() => oldMedia.forEach((old) => old.remove()), immediate ? 750 : 800);
  if (item.type === 'video') {
    media.play().catch(() => {});
    if (!state.playing) media.pause();
  }
}

function renderSlide(idx, immediate = false, dir = 1) {
  clearTimer();
  photoElapsed = 0;
  if (state.slides.length === 0) return;
  const token = ++renderToken;
  state.ended = false;

  const group = state.slides[idx];
  const slideEl = document.createElement('div');
  slideEl.className = 'slide' + (group.length > 1 ? ' multi' : '');

  let hasVideo = false;
  let primaryVideo = null;

  const imageJobs = [];

  group.forEach((item) => {
    if (item.type === 'video') {
      hasVideo = true;
      const v = document.createElement('video');
      v.className = 'media-item';
      v.src = getItemUrl(item);
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.muted = state.videoMute;
      v.autoplay = true;
      v.preload = 'auto';
      primaryVideo = v;
      slideEl.appendChild(v);
    } else {
      const img = document.createElement('img');
      img.className = 'media-item';
      img.alt = '';
      if (state.motion) {
        // 等倍(1.0)未満にならないよう、拡大→等倍 / 等倍→拡大 のどちらかにする
        img.classList.add(Math.random() < 0.5 ? 'kb-in' : 'kb-out');
        img.style.setProperty('--kb-origin', `${20 + Math.random() * 60}% ${20 + Math.random() * 60}%`);
        img.style.setProperty('--kb-dur', `${state.duration + 1}s`);
      }
      if (group.length > 1) {
        // 複数配置は枠で囲み、枠内でクリップ・中央寄せする
        const frame = document.createElement('div');
        frame.className = 'kb-frame';
        frame.appendChild(img);
        slideEl.appendChild(frame);
      } else {
        slideEl.appendChild(img);
      }
      imageJobs.push(prepareImage(item, img));
    }
  });

  Promise.race([
    Promise.all(imageJobs),
    new Promise(resolve => setTimeout(resolve, 4000))
  ]).then(() => {
    if (token !== renderToken) return;
    showSlide(slideEl, idx, immediate, dir, hasVideo, primaryVideo);
  });
}

// 「全体を表示」では、拡大が写真の表示領域（余白を除く）からはみ出さないよう
// スライド自体を写真の描画範囲でクリップする
function clipMotion(slideEl) {
  // 複数配置（全体を表示）は、全画像を同じ高さに揃えて中央に寄せる
  const frames = Array.from(slideEl.querySelectorAll('.kb-frame'));
  if (frames.length) {
    const ars = frames.map((f) => {
      const m = f.firstElementChild;
      const nw = m.naturalWidth || m.width;
      const nh = m.naturalHeight || m.height;
      return nw && nh ? nw / nh : 0;
    });
    if (state.fitMode === 'contain' && ars.every(Boolean)) {
      const cs = getComputedStyle(slideEl);
      const availW = slideEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
        - (parseFloat(cs.columnGap) || 0) * (frames.length - 1);
      const availH = slideEl.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const h = Math.min(availH, availW / ars.reduce((a, b) => a + b, 0));
      frames.forEach((f, k) => {
        f.style.flex = 'none';
        f.style.width = `${h * ars[k]}px`;
        f.style.height = `${h}px`;
      });
    } else {
      frames.forEach((f) => {
        f.style.flex = '';
        f.style.width = '';
        f.style.height = '';
      });
    }
  }
  slideEl.querySelectorAll('.kb-in, .kb-out').forEach((el) => {
    const target = el.parentElement.classList.contains('kb-frame') ? el.parentElement : slideEl;
    const nw = el.naturalWidth || el.width;
    const nh = el.naturalHeight || el.height;
    if (state.fitMode !== 'contain' || !nw || !nh) {
      target.style.clipPath = '';
      return;
    }
    const bw = el.offsetWidth;
    const bh = el.offsetHeight;
    const scale = Math.min(bw / nw, bh / nh);
    const rw = nw * scale;
    const rh = nh * scale;
    const left = el.offsetLeft + (bw - rw) / 2;
    const top = el.offsetTop + (bh - rh) / 2;
    const right = target.clientWidth - left - rw;
    const bottom = target.clientHeight - top - rh;
    target.style.clipPath = `inset(${top}px ${right}px ${bottom}px ${left}px)`;
  });
}

window.addEventListener('resize', () => {
  const active = stage.querySelector('.slide.active');
  if (active) clipMotion(active);
});

function showSlide(slideEl, idx, immediate, dir, hasVideo, primaryVideo) {
  const oldSlides = Array.from(stage.querySelectorAll('.slide'));
  const tr = immediate ? 'fade' : pickTransition();

  updateStageBackground(state.slides[idx], immediate);
  stage.appendChild(slideEl);
  clipMotion(slideEl);

  if (immediate || oldSlides.length === 0) {
    slideEl.classList.add('active');
    oldSlides.forEach(s => s.remove());
  } else {
    slideEl.classList.add('active', `tr-${tr}`, 'entering');
    if (dir < 0) slideEl.classList.add('back');
    oldSlides.forEach((old) => {
      old.classList.remove('entering');
      old.classList.add(`tr-${tr}`, 'leaving');
      if (dir < 0) old.classList.add('back');
      setTimeout(() => old.remove(), 750);
    });
  }

  updateCounter();
  preloadUpcomingVideos(idx);
  // 遷移アニメーション中は重い処理を避け、終わってから先読みする
  setTimeout(() => {
    if (idx === state.index && !state.ended) preloadNearbyImages(idx);
  }, immediate ? 0 : 800);

  if (hasVideo && primaryVideo) {
    primaryVideo.play().catch(() => {});
    primaryVideo.onended = () => {
      if (state.playing) nextSlide();
    };
  } else if (state.playing) {
    photoElapsed = 0;
    state.timer = setTimeout(nextSlide, state.duration * 1000);
  }
}

function showEnd() {
  clearTimer();
  renderToken++;
  stageBackground.querySelectorAll('.stage-background-media').forEach((media) => {
    if (media.tagName === 'VIDEO') media.pause();
    media.classList.remove('active');
    setTimeout(() => media.remove(), 750);
  });
  state.ended = true;
  state.playing = false;
  updatePlayLabel();
  counter.textContent = t('ended');

  const oldSlides = Array.from(stage.querySelectorAll('.slide'));
  oldSlides.forEach(old => {
    old.querySelectorAll('video').forEach(v => v.pause());
    old.classList.remove('entering');
    old.classList.add('tr-fade', 'leaving');
    setTimeout(() => old.remove(), 750);
  });

  const endEl = document.createElement('div');
  endEl.className = 'slide end-slide active tr-fade entering';
  endEl.innerHTML = `<p>${t('endTitle')}</p><button type="button">${t('replay')}</button>`;
  endEl.querySelector('button').addEventListener('click', (e) => {
    e.stopPropagation();
    restart();
  });
  stage.appendChild(endEl);
}

function restart() {
  state.index = 0;
  state.playing = true;
  updatePlayLabel();
  renderSlide(0);
}

function nextSlide() {
  if (state.slides.length === 0 || state.ended) return;
  if (!state.loop && state.index === state.slides.length - 1) {
    showEnd();
    return;
  }
  state.index = (state.index + 1) % state.slides.length;
  renderSlide(state.index);
}

function prevSlide() {
  if (state.slides.length === 0) return;
  if (!state.ended && !state.loop && state.index === 0) return;
  if (!state.ended) state.index = (state.index - 1 + state.slides.length) % state.slides.length;
  renderSlide(state.index, false, -1);
}

function togglePlay() {
  if (state.ended) {
    restart();
    return;
  }
  state.playing = !state.playing;
  updatePlayLabel();

  const backgroundVideo = stageBackground.querySelector('video.active');
  if (backgroundVideo) {
    if (state.playing) backgroundVideo.play().catch(() => {});
    else backgroundVideo.pause();
  }
  const currentVideo = stage.querySelector('.slide.active video');
  if (state.playing) {
    if (currentVideo) {
      currentVideo.play().catch(() => {});
    } else {
      photoElapsed = 0;
    state.timer = setTimeout(nextSlide, state.duration * 1000);
    }
  } else {
    clearTimer();
    if (currentVideo) currentVideo.pause();
  }
}

function toggleUI() {
  if (state.items.length === 0) return;
  state.uiVisible = !state.uiVisible;
  topbar.classList.toggle('hidden', !state.uiVisible);
  controls.classList.toggle('hidden', !state.uiVisible);
}

function clearAll() {
  clearTimer();
  state.items.forEach(item => {
    if (item.url) URL.revokeObjectURL(item.url);
  });
  state.items = [];
  state.slides = [];
  state.index = 0;
  state.ended = false;
  scaledCache.clear();
  stage.innerHTML = '';
  stageBackground.innerHTML = '';
  empty.classList.remove('hidden');
  topbar.classList.add('hidden');
  controls.classList.add('hidden');
  closeSettings();
}

function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement;
}

function updateFullscreenButton() {
  const key = getFullscreenElement() ? 'exitFullscreen' : 'enterFullscreen';
  fullscreenBtn.classList.toggle('active', Boolean(getFullscreenElement()));
  fullscreenBtn.dataset.i18nAria = key;
  fullscreenBtn.setAttribute('aria-label', t(key));
  fullscreenBtn.title = t(key);
}

async function toggleFullscreen() {
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  const enter = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;

  try {
    if (getFullscreenElement() && exit) {
      await exit.call(document);
    } else if (!getFullscreenElement() && enter) {
      await enter.call(document.documentElement);
    }
  } catch {
    // Browsers can reject fullscreen when the page is not in an allowed context.
  }
}

function openSettings() {
  settingsPanel.classList.add('open');
  backdrop.classList.add('open');
}

function closeSettings() {
  settingsPanel.classList.remove('open');
  backdrop.classList.remove('open');
}

function queueSelectedFiles(input) {
  const fileList = input.files;
  pickerWaiting = false;
  clearTimeout(pickerTimer);
  if (!fileList?.length) {
    loading.classList.remove('open');
    return;
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      handleFiles(fileList).finally(() => {
        input.value = '';
      });
    });
  });
}

let pickerWaiting = false;
let pickerTimer = null;

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let iCloudNoticeShown = false;

if (isIOS && !window.navigator.standalone) {
  document.getElementById('iosInstall').hidden = false;
}

function showPickerWaiting() {
  if (isIOS && !iCloudNoticeShown) {
    iCloudNoticeShown = true;
    alert(t('iCloudNotice'));
  }
  pickerWaiting = true;
  clearTimeout(pickerTimer);
  loadingProgress.removeAttribute('value');
  loadingText.textContent = t('preparingImages');
  loading.classList.add('open');
}

function hidePickerWaiting() {
  clearTimeout(pickerTimer);
  if (!pickerWaiting) return;
  pickerWaiting = false;
  loading.classList.remove('open');
}

// ピッカーのキャンセル時は change が来ないため、復帰後に猶予を置いて閉じる
function onPickerReturn() {
  if (!pickerWaiting) return;
  clearTimeout(pickerTimer);
  pickerTimer = setTimeout(hidePickerWaiting, 2000);
}

document.querySelectorAll('label[for="fileInput"], label[for="folderInput"]')
  .forEach(label => label.addEventListener('click', showPickerWaiting));
// キャンセル時に focus が来ない環境向け：cancel イベントと、オーバーレイのタップで閉じる
[fileInput, folderInput].forEach(input => input.addEventListener('cancel', hidePickerWaiting));
loading.addEventListener('click', hidePickerWaiting);
window.addEventListener('focus', onPickerReturn);
window.addEventListener('pageshow', onPickerReturn);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) onPickerReturn();
});

// Event listeners
fileInput.addEventListener('change', (e) => {
  queueSelectedFiles(e.currentTarget);
});

folderInput.addEventListener('change', (e) => {
  queueSelectedFiles(e.currentTarget);
});

let swipeStart = null;
let swiped = false;
stage.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  swipeStart = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  swiped = false;
}, { passive: true });
stage.addEventListener('touchend', (e) => {
  if (!swipeStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - swipeStart.x;
  const dy = t.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    swiped = true;
    if (dx < 0) nextSlide(); else prevSlide();
  }
}, { passive: true });
stage.addEventListener('click', (e) => {
  if (swiped) { swiped = false; return; }
  if (state.items.length === 0) return;
  const ratio = e.clientX / window.innerWidth;
  if (ratio < 0.3) prevSlide();
  else if (ratio > 0.7) nextSlide();
  else toggleUI();
});
prevBtn.addEventListener('click', prevSlide);
nextBtn.addEventListener('click', nextSlide);
playPauseBtn.addEventListener('click', togglePlay);

openSettingsBtn.addEventListener('click', openSettings);
fullscreenBtn.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', updateFullscreenButton);
document.addEventListener('webkitfullscreenchange', updateFullscreenButton);
const fullscreenSupported = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
fullscreenBtn.hidden = !fullscreenSupported;
document.getElementById('openSettingsTop').addEventListener('click', openSettings);
closeSettingsBtn.addEventListener('click', closeSettings);
backdrop.addEventListener('click', closeSettings);

fitModeGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  state.fitMode = btn.dataset.value;
  fitModeGroup.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
  applyVisualVars();
  const active = stage.querySelector('.slide.active');
  if (active) clipMotion(active);
  saveSettings();
});

const onDurationChange = () => {
  state.duration = Number(durationRange.value);
  durationVal.textContent = t('seconds', { n: state.duration });
  saveSettings();
  // 表示中の写真のタイマーも新しい秒数で張り直す
  const current = stage.querySelector('.slide.active');
  if (state.playing && !state.ended && current && !current.querySelector('video')) {
    clearTimer();
    photoElapsed = 0;
    state.timer = setTimeout(nextSlide, state.duration * 1000);
  }
};
durationRange.addEventListener('input', onDurationChange);
durationRange.addEventListener('change', onDurationChange);

portraitGroup.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  state.portraitCount = Number(btn.dataset.value);
  portraitGroup.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
  saveSettings();
  if (state.items.length > 0) {
    if (state.portraitCount > 1) await prepareMissingImageOrientations();
    buildSlides();
    renderSlide(state.index, true);
  }
});

transitionSelect.addEventListener('change', () => {
  state.transition = transitionSelect.value;
  saveSettings();
});

shuffleCheck.addEventListener('change', () => {
  state.shuffle = shuffleCheck.checked;
  saveSettings();
  if (state.items.length > 0) {
    buildSlides();
    state.index = 0;
    renderSlide(state.index, true);
  }
});

videoMuteCheck.addEventListener('change', () => {
  state.videoMute = videoMuteCheck.checked;
  stage.querySelectorAll('video').forEach(v => { v.muted = state.videoMute; });
  saveSettings();
});

loopCheck.addEventListener('change', () => {
  state.loop = loopCheck.checked;
  saveSettings();
});

motionCheck.addEventListener('change', () => {
  state.motion = motionCheck.checked;
  saveSettings();
});

langSelect.addEventListener('change', () => {
  state.lang = langSelect.value;
  setLang(state.lang);
  saveSettings();
});

clearBtn.addEventListener('click', clearAll);
reloadBtn.addEventListener('click', () => {
  if (state.items.length === 0 || confirm(t('reloadConfirm'))) location.reload();
});

window.addEventListener('beforeunload', () => {
  state.items.forEach(item => {
    if (item.url) URL.revokeObjectURL(item.url);
  });
});

loadSettings();
setLang(state.lang || detectLang());
syncSettingsUI();
applyVisualVars();

requestAnimationFrame(updateSeekbar);
