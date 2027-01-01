const I18N = {
  ja: {
    appVersion: 'アプリバージョン',
    heroLead: '写真・動画をブラウザだけで再生するスライドショー',
    heroFeat1: 'ファイルはアップロードされず、端末内だけで処理',
    heroFeat2: 'トランジション・表示秒数・縦画像の複数配置を設定可能',
    heroFeat3: '動画の再生、シャッフル、ミュート、ループに対応',
    selectFiles: 'ファイルを選択',
    selectFolder: 'フォルダを選択',
    settings: '設定',
    enterFullscreen: '全画面表示',
    exitFullscreen: '全画面表示を終了',
    iosInstall: '共有ボタン →「ホーム画面に追加」から起動すると、全画面で表示できます。',
    loadNotice: '選択後、読み込みに時間がかかる場合があります。',
    preparingMedia: 'メディアを準備しています',
    addFiles: 'ファイル追加',
    addFolder: 'フォルダ追加',
    prev: '前へ',
    next: '次へ',
    pause: '一時停止',
    play: '再生',
    close: '閉じる',
    fitMode: '表示方法',
    fitContain: '全体を表示',
    fitCover: '画面いっぱい',
    duration: '表示秒数（写真）',
    seconds: '{n}秒',
    portrait: '縦画像の複数配置',
    one: '1枚',
    two: '2枚',
    three: '3枚',
    transition: 'トランジション',
    random: 'ランダム',
    fade: 'フェード',
    slide: 'スライド',
    zoom: 'ズーム',
    flip: 'フリップ',
    blur: 'ブラー',
    shuffle: 'シャッフル',
    videoMute: '動画ミュート',
    loop: 'ループ再生',
    motion: '拡大・縮小の動き',
    language: '言語',
    clear: 'リストをクリア',
    reload: '再読み込み',
    reloadConfirm: 'アプリを再読み込みします。読み込み済みのファイルはクリアされます。',
    ended: '終了',
    endTitle: 'おわり',
    replay: 'もう一度見る',
    preparingImages: '画像を準備中…',
    iCloudNotice: 'iCloud上の写真・動画を選ぶと、ダウンロードに時間がかかる場合があります。選択後、しばらくお待ちください。'
  },
  en: {
    appVersion: 'App version',
    heroLead: 'A slideshow that plays your photos and videos right in the browser',
    heroFeat1: 'Files are never uploaded; everything stays on your device',
    heroFeat2: 'Customize transitions, display time, and multi-portrait layout',
    heroFeat3: 'Supports video playback, shuffle, mute, and looping',
    selectFiles: 'Select files',
    selectFolder: 'Select folder',
    settings: 'Settings',
    enterFullscreen: 'Enter full screen',
    exitFullscreen: 'Exit full screen',
    iosInstall: 'Tap Share → "Add to Home Screen" to launch in full screen.',
    loadNotice: 'Loading may take a while after you select files.',
    preparingMedia: 'Preparing media',
    addFiles: 'Add files',
    addFolder: 'Add folder',
    prev: 'Prev',
    next: 'Next',
    pause: 'Pause',
    play: 'Play',
    close: 'Close',
    fitMode: 'Display mode',
    fitContain: 'Fit',
    fitCover: 'Fill',
    duration: 'Photo duration',
    seconds: '{n}s',
    portrait: 'Portrait images per slide',
    one: '1',
    two: '2',
    three: '3',
    transition: 'Transition',
    random: 'Random',
    fade: 'Fade',
    slide: 'Slide',
    zoom: 'Zoom',
    flip: 'Flip',
    blur: 'Blur',
    shuffle: 'Shuffle',
    videoMute: 'Mute videos',
    loop: 'Loop',
    motion: 'Zoom in/out motion',
    language: 'Language',
    clear: 'Clear list',
    reload: 'Reload',
    reloadConfirm: 'Reload the app? Loaded files will be cleared.',
    ended: 'End',
    endTitle: 'The end',
    replay: 'Watch again',
    preparingImages: 'Preparing images…',
    iCloudNotice: 'Photos and videos stored in iCloud may take a while to download. Please wait after selecting them.'
  }
};

const LANGS = Object.keys(I18N);
let currentLang = 'ja';

function detectLang() {
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'ja';
  return nav.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}

function t(key, params) {
  let text = (I18N[currentLang] && I18N[currentLang][key]) || I18N.ja[key] || key;
  if (params) {
    Object.keys(params).forEach((name) => {
      text = text.replace(`{${name}}`, params[name]);
    });
  }
  return text;
}

function applyI18n() {
  document.documentElement.lang = currentLang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
}
