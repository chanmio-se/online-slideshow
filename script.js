const stage = document.getElementById('stage');
const empty = document.getElementById('empty');
const topbar = document.getElementById('topbar');
const controls = document.getElementById('controls');
const counter = document.getElementById('counter');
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

const fitModeGroup = document.getElementById('fitModeGroup');
const marginField = document.getElementById('marginField');
const marginRange = document.getElementById('marginRange');
const marginVal = document.getElementById('marginVal');
const durationRange = document.getElementById('durationRange');
const durationVal = document.getElementById('durationVal');
const portraitGroup = document.getElementById('portraitGroup');
const transitionSelect = document.getElementById('transitionSelect');
const shuffleCheck = document.getElementById('shuffleCheck');
const videoMuteCheck = document.getElementById('videoMuteCheck');
const videoLoopCheck = document.getElementById('videoLoopCheck');
const clearBtn = document.getElementById('clearBtn');

const TRANSITIONS = ['fade', 'slide', 'zoom', 'flip', 'blur'];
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
  videoLoop: false
};

function loadSettings() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SETTINGS_STORAGE_KEY) || '{}');
    if (['contain', 'cover'].includes(saved.fitMode)) state.fitMode = saved.fitMode;
    if (Number.isFinite(saved.margin) && saved.margin >= 0 && saved.margin <= 60) state.margin = saved.margin;
    if (Number.isFinite(saved.duration) && saved.duration >= 1 && saved.duration <= 30) state.duration = saved.duration;
    if ([1, 2, 3].includes(saved.portraitCount)) state.portraitCount = saved.portraitCount;
    if (['random', ...TRANSITIONS].includes(saved.transition)) state.transition = saved.transition;
    if (typeof saved.shuffle === 'boolean') state.shuffle = saved.shuffle;
    if (typeof saved.videoMute === 'boolean') state.videoMute = saved.videoMute;
    if (typeof saved.videoLoop === 'boolean') state.videoLoop = saved.videoLoop;
  } catch {
    try {
      sessionStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Continue with defaults when session storage is unavailable.
    }
  }
}

function saveSettings() {
  try {
    sessionStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({
      fitMode: state.fitMode,
      margin: state.margin,
      duration: state.duration,
      portraitCount: state.portraitCount,
      transition: state.transition,
      shuffle: state.shuffle,
      videoMute: state.videoMute,
      videoLoop: state.videoLoop
    }));
  } catch {
    // Settings remain available for the current page even if storage is unavailable.
  }
}

function syncSettingsUI() {
  fitModeGroup.querySelectorAll('button').forEach(button => {
    button.classList.toggle('active', button.dataset.value === state.fitMode);
  });
  marginRange.value = state.margin;
  marginVal.textContent = `${state.margin}px`;
  durationRange.value = state.duration;
  durationVal.textContent = `${state.duration}秒`;
  portraitGroup.querySelectorAll('button').forEach(button => {
    button.classList.toggle('active', Number(button.dataset.value) === state.portraitCount);
  });
  transitionSelect.value = state.transition;
  shuffleCheck.checked = state.shuffle;
  videoMuteCheck.checked = state.videoMute;
  videoLoopCheck.checked = state.videoLoop;
}

function applyVisualVars() {
  document.documentElement.style.setProperty('--fit-mode', state.fitMode);
  const pad = state.fitMode === 'contain' ? state.margin : 0;
  document.documentElement.style.setProperty('--slide-padding', `${pad}px`);
  marginField.style.display = state.fitMode === 'contain' ? 'flex' : 'none';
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

async function prepareFile(file, detectOrientation) {
  const url = URL.createObjectURL(file);
  const type = file.type.startsWith('video/') ? 'video' : 'image';
  const isPortrait = type === 'image' && detectOrientation
    ? await detectImageOrientation(url)
    : false;
  return {
    url,
    type,
    name: file.name,
    modifiedAt: file.lastModified,
    isPortrait,
    orientationReady: type === 'video' || detectOrientation
  };
}

async function prepareMissingImageOrientations() {
  const pending = state.items.filter(item => item.type === 'image' && !item.orientationReady);
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < pending.length) {
      const item = pending[nextIndex++];
      item.isPortrait = await detectImageOrientation(item.url);
      item.orientationReady = true;
    }
  };
  await Promise.all(Array.from({ length: Math.min(2, pending.length) }, worker));
}

async function prepareFilesInBatches(files, onComplete) {
  const prepared = new Array(files.length);
  const detectOrientation = state.portraitCount > 1;
  let nextIndex = 0;
  const worker = async () => {
    let processed = 0;
    while (nextIndex < files.length) {
      const index = nextIndex++;
      prepared[index] = await prepareFile(files[index], detectOrientation);
      onComplete(prepared[index], index);
      processed++;
      if (processed % 16 === 0) await yieldToBrowser();
    }
  };
  const workerCount = Math.min(detectOrientation ? 2 : 1, files.length);
  await Promise.all(Array.from({ length: workerCount }, worker));
  return prepared;
}

async function handleFiles(fileList) {
  const files = Array.from(fileList || []).filter(f =>
    f.type.startsWith('image/') || f.type.startsWith('video/')
  );
  if (files.length === 0) return;

  files.sort((a, b) =>
    a.lastModified - b.lastModified || a.name.localeCompare(b.name, 'ja')
  );

  const wasEmpty = state.items.length === 0;
  let completed = 0;
  loadingProgress.max = files.length;
  loadingProgress.value = 0;
  loadingText.textContent = `0 / ${files.length}`;
  loading.classList.add('open');

  const added = await prepareFilesInBatches(files, () => {
    completed++;
    loadingProgress.value = completed;
    loadingText.textContent = `${completed} / ${files.length}`;
  });

  state.items.push(...added);
  buildSlides();
  loading.classList.remove('open');

  empty.classList.add('hidden');
  topbar.classList.remove('hidden');
  controls.classList.remove('hidden');

  if (wasEmpty) {
    state.index = 0;
    state.playing = true;
    playPauseBtn.textContent = '一時停止';
    renderSlide(state.index, true);
  } else {
    updateCounter();
  }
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

function renderSlide(idx, immediate = false) {
  clearTimer();
  if (state.slides.length === 0) return;

  const group = state.slides[idx];
  const slideEl = document.createElement('div');
  slideEl.className = 'slide' + (group.length > 1 ? ' multi' : '');

  let hasVideo = false;
  let primaryVideo = null;

  group.forEach((item) => {
    if (item.type === 'video') {
      hasVideo = true;
      const v = document.createElement('video');
      v.className = 'media-item';
      v.src = item.url;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.muted = state.videoMute;
      v.loop = state.videoLoop;
      v.autoplay = true;
      primaryVideo = v;
      slideEl.appendChild(v);
    } else {
      const img = document.createElement('img');
      img.className = 'media-item';
      img.src = item.url;
      img.alt = '';
      slideEl.appendChild(img);
    }
  });

  const oldSlides = Array.from(stage.querySelectorAll('.slide'));
  const tr = immediate ? 'fade' : pickTransition();

  stage.appendChild(slideEl);

  if (immediate || oldSlides.length === 0) {
    slideEl.classList.add('active');
    oldSlides.forEach(s => s.remove());
  } else {
    slideEl.classList.add('active', `tr-${tr}`, 'entering');
    oldSlides.forEach((old) => {
      old.classList.remove('entering');
      old.classList.add(`tr-${tr}`, 'leaving');
      setTimeout(() => old.remove(), 750);
    });
  }

  updateCounter();

  if (hasVideo && primaryVideo) {
    primaryVideo.play().catch(() => {});
    if (!state.videoLoop) {
      primaryVideo.onended = () => {
        if (state.playing) nextSlide();
      };
    }
  } else if (state.playing) {
    state.timer = setTimeout(nextSlide, state.duration * 1000);
  }
}

function nextSlide() {
  if (state.slides.length === 0) return;
  state.index = (state.index + 1) % state.slides.length;
  renderSlide(state.index);
}

function prevSlide() {
  if (state.slides.length === 0) return;
  state.index = (state.index - 1 + state.slides.length) % state.slides.length;
  renderSlide(state.index);
}

function togglePlay() {
  state.playing = !state.playing;
  playPauseBtn.textContent = state.playing ? '一時停止' : '再生';

  const currentVideo = stage.querySelector('.slide.active video');
  if (state.playing) {
    if (currentVideo) {
      currentVideo.play().catch(() => {});
    } else {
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
  state.items.forEach(item => URL.revokeObjectURL(item.url));
  state.items = [];
  state.slides = [];
  state.index = 0;
  stage.innerHTML = '';
  empty.classList.remove('hidden');
  topbar.classList.add('hidden');
  controls.classList.add('hidden');
  closeSettings();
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

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const files = Array.from(fileList || []);
      input.value = '';
      handleFiles(files);
    });
  });
}

// Event listeners
fileInput.addEventListener('change', (e) => {
  queueSelectedFiles(e.currentTarget);
});

folderInput.addEventListener('change', (e) => {
  queueSelectedFiles(e.currentTarget);
});

stage.addEventListener('click', toggleUI);
prevBtn.addEventListener('click', prevSlide);
nextBtn.addEventListener('click', nextSlide);
playPauseBtn.addEventListener('click', togglePlay);

openSettingsBtn.addEventListener('click', openSettings);
closeSettingsBtn.addEventListener('click', closeSettings);
backdrop.addEventListener('click', closeSettings);

fitModeGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  state.fitMode = btn.dataset.value;
  fitModeGroup.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
  applyVisualVars();
  saveSettings();
});

marginRange.addEventListener('input', () => {
  state.margin = Number(marginRange.value);
  marginVal.textContent = `${state.margin}px`;
  applyVisualVars();
  saveSettings();
});

durationRange.addEventListener('input', () => {
  state.duration = Number(durationRange.value);
  durationVal.textContent = `${state.duration}秒`;
  saveSettings();
});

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

videoLoopCheck.addEventListener('change', () => {
  state.videoLoop = videoLoopCheck.checked;
  stage.querySelectorAll('video').forEach(v => { v.loop = state.videoLoop; });
  saveSettings();
});

clearBtn.addEventListener('click', clearAll);

window.addEventListener('beforeunload', () => {
  state.items.forEach(item => URL.revokeObjectURL(item.url));
});

loadSettings();
syncSettingsUI();
applyVisualVars();
