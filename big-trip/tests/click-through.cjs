// Presses every button of the opening. Usage: node tests/click-through.cjs <url> <screenshot folder>
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const [url, out] = process.argv.slice(2);
const iphone = { ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1 };
const VIEWS = [['phone-light', { ...iphone, colorScheme: 'light' }], ['phone-dark', { ...iphone, colorScheme: 'dark' }],
  ['desktop-light', { viewport: { width: 1440, height: 900 }, colorScheme: 'light' }], ['small-dark', { viewport: { width: 360, height: 600 }, colorScheme: 'dark', reducedMotion: 'reduce' }]];

async function run(browser, [name, opts]) {
  const ctx = await browser.newContext({ ...opts, locale: 'he-IL' });
  const p = await ctx.newPage(); const errors = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const btn = (n) => p.getByRole('button', { name: n, exact: true });
  const title = (t) => p.getByRole('heading', { name: t }).waitFor();
  const shot = async (s) => { await p.waitForTimeout(800); await p.screenshot({ path: `${out}/${name}-${s}.png` });
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'sideways scroll'); };
  await p.goto(url); await title(/מתי יוצאים/); await shot('1-start');
  const box = await p.locator('.pond').boundingBox(); await p.mouse.click(box.width / 2, box.height / 2);

  await btn('יש לנו תאריך').click(); await title('באיזה תאריך יוצאים?');
  assert.equal(await p.locator('.btn.main').isDisabled(), true);
  await p.fill('#departure', '2020-01-01'); assert.equal(await p.locator('.btn.main').isDisabled(), true);
  const y = new Date().getFullYear() + 1;
  await p.fill('#departure', `${y}-03-15`); await shot('2-date'); await btn('ממשיכים').click(); await title('לאילו חלקים בעולם?');
  await btn('חזרה').click(); assert.equal(await p.inputValue('#departure'), `${y}-03-15`);
  await btn('חזרה').click(); await title(/מתי יוצאים/);

  await btn('בערך, לפי חודש').click(); await title('באיזה חודש בערך?');
  await p.locator('.pill').nth(3).click(); await shot('3-month'); await btn('ממשיכים').click(); await title('לאילו חלקים בעולם?');
  await btn('חזרה').click(); await btn('חזרה').click();
  await btn('עוד לא יודעים').click(); await title('לאילו חלקים בעולם?');
  assert.equal(await p.locator('.pill').count(), 5); assert.equal(await btn('אפריקה').count(), 0); await shot('4-where');
  for (const b of await p.locator('.pill').all()) await b.click();
  assert.equal(await p.locator('.btn.main').isDisabled(), true);
  for (const b of await p.locator('.pill').all()) await b.click();
  await p.locator('#far').click(); assert.equal(await p.locator('.pill').count(), 9);
  await btn('אפריקה').click(); await shot('5-far');
  await p.locator('#far').click(); assert.equal(await btn('אפריקה').count(), 0);
  await btn('ממשיכים').click(); await title('מה מושך אתכם?');
  assert.equal(await p.locator('.btn.main').isDisabled(), true);
  for (const b of await p.locator('.pill').all()) await b.click();
  await p.getByText('בחרתם 12 דברים').waitFor(); for (const i of [0, 4, 7]) await p.locator('.pill').nth(i).click(); await shot('6-interests');
  await p.reload(); await p.getByText('בחרתם 9 דברים').waitFor();
  await btn('ממשיכים').click(); await title('מכאן מתחילים');
  assert.equal(await p.locator('.regions h3').count(), 5); assert.equal(await p.getByText('אפריקה', { exact: true }).count(), 0); await shot('7-done');
  await btn('להוסיף יבשות אחרות').click(); await title('לאילו חלקים בעולם?'); await btn('אפריקה').click();
  await btn('ממשיכים').click(); await btn('ממשיכים').click(); await p.getByRole('heading', { name: 'אפריקה', exact: true }).waitFor();
  await btn('לשנות תשובות').click(); await title(/מתי יוצאים/);
  assert.deepEqual(errors, []); await ctx.close(); console.log('ok', name);
}
(async () => {
  const browser = await chromium.launch(); let bad = 0;
  await Promise.all(VIEWS.map((v) => run(browser, v).catch((e) => { bad++; console.error('FAIL', v[0], e.message); })));
  await browser.close(); process.exit(bad ? 1 : 0);
})();
