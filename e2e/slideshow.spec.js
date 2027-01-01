const { test, expect } = require('@playwright/test');

// 1x1 PNG を縦横比違いで用意する代わりに、同じ最小PNGを名前違いで使う
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

const images = (n) => Array.from({ length: n }, (_, i) => ({
  name: `p${i}.png`,
  mimeType: 'image/png',
  buffer: PNG
}));

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  await page.route(/cloudflareinsights/, (route) => route.abort());
  await page.goto('/index.html');
});

async function load(page, n = 3) {
  await page.setInputFiles('#fileInput', images(n));
  await expect(page.locator('.slide.active')).toHaveCount(1);
  await expect(page.locator('#stageBackground .stage-background-media.active')).toHaveCount(1);
  await expect(page.locator('#counter')).toHaveText(`1 / ${n}`);
}

async function openSettings(page) {
  await page.evaluate(() => document.getElementById('openSettings').click());
  await expect(page.locator('#settings.open')).toBeVisible();
}

test('空の状態でファイル選択UIが表示される', async ({ page }) => {
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('label[for="fileInput"]').first()).toHaveText('ファイルを選択');
});

test('次へ・前へボタンで遷移し、ループする', async ({ page }) => {
  await load(page, 3);
  await page.evaluate(() => document.getElementById('prevBtn').click());
  await expect(page.locator('#counter')).toHaveText('3 / 3');
  await page.evaluate(() => document.getElementById('nextBtn').click());
  await expect(page.locator('#counter')).toHaveText('1 / 3');
});

test('画面の左右タップで前後に遷移できる', async ({ page }) => {
  await load(page, 3);
  const { width, height } = page.viewportSize();
  await page.mouse.click(width * 0.9, height / 2);
  await expect(page.locator('#counter')).toHaveText('2 / 3');
  await page.mouse.click(width * 0.1, height / 2);
  await expect(page.locator('#counter')).toHaveText('1 / 3');
});

test('左右スワイプで前後に遷移できる', async ({ page }) => {
  await load(page, 3);
  const swipe = (fromX, toX) => page.evaluate(([a, b]) => {
    const stage = document.getElementById('stage');
    const touch = (x) => new Touch({ identifier: 1, target: stage, clientX: x, clientY: 200 });
    const fire = (type, x) => stage.dispatchEvent(new TouchEvent(type, {
      bubbles: true,
      touches: type === 'touchend' ? [] : [touch(x)],
      changedTouches: [touch(x)]
    }));
    fire('touchstart', a);
    fire('touchend', b);
  }, [fromX, toX]);

  await swipe(300, 100);
  await expect(page.locator('#counter')).toHaveText('2 / 3');
  await swipe(100, 300);
  await expect(page.locator('#counter')).toHaveText('1 / 3');
});

test('ループをオフにすると最後に「おわり」画面が出て、再開できる', async ({ page }) => {
  await load(page, 2);
  await openSettings(page);
  await page.locator('label[for="loopCheck"]').click();
  await page.evaluate(() => document.getElementById('closeSettings').click());
  await page.evaluate(() => document.getElementById('nextBtn').click());
  await expect(page.locator('#counter')).toHaveText('2 / 2');
  await page.evaluate(() => document.getElementById('nextBtn').click());
  await expect(page.locator('.end-slide')).toBeVisible();
  await expect(page.locator('#counter')).toHaveText('終了');
  await page.locator('.end-slide button').dispatchEvent('click');
  await expect(page.locator('#counter')).toHaveText('1 / 2');
});

test('秒数スライダーで表示が更新され、その秒数で自動送りされる', async ({ page }) => {
  await load(page, 3);
  await openSettings(page);
  await page.locator('#durationRange').fill('1');
  await expect(page.locator('#durationVal')).toHaveText('1秒');
  await expect(page.locator('#counter')).toHaveText('2 / 3', { timeout: 3000 });
});

test('全画面ボタンで全画面表示を切り替えられる', async ({ page }) => {
  await page.evaluate(() => {
    window.fullscreenRequests = 0;
    document.documentElement.requestFullscreen = async () => {
      window.fullscreenRequests += 1;
    };
  });
  await load(page, 1);
  await expect(page.locator('#fullscreenBtn')).toBeVisible();
  await page.evaluate(() => document.getElementById('fullscreenBtn').click());
  await expect.poll(() => page.evaluate(() => window.fullscreenRequests)).toBe(1);
});

test('バージョンが設定画面内に表示される', async ({ page }) => {
  await expect(page.locator('#settings #version')).toHaveText(/^v\d+\.\d+\.\d+$/);
});

test('言語を英語に切り替えられ、保存される', async ({ page }) => {
  await openSettings(page);
  await page.locator('#langSelect').selectOption('en');
  await expect(page.locator('#settings h2')).toHaveText('Settings');
  await expect(page.locator('#durationVal')).toHaveText('5s');
  await page.reload();
  await expect(page.locator('#langSelect')).toHaveValue('en');
});

test('ブラウザ言語が英語なら英語で表示される', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US' });
  const page = await context.newPage();
  await page.route(/cloudflareinsights/, (route) => route.abort());
  await page.goto('http://127.0.0.1:4173/index.html');
  await expect(page.locator('label[for="fileInput"]').first()).toHaveText('Select files');
  await context.close();
});
