/**
 * Runs the built extension for a GM and a player, each in their own browser, inside a stand-in Owlbear room. Run `npm run build` first.
 * SHOTS=/some/dir saves pictures. BRIDGE=/path/to/owl20/content.js uses the real browser extension's script. EXT_URL=https://... tests a published copy.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const file = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

const cases = JSON.parse(file('./beyond20.json'));
const ext = await preview({ preview: { port: 4841, strictPort: true }, logLevel: 'error' });
const host = createServer((_, res) => res.setHeader('content-type', 'text/html').end(file('./host.html'))).listen(4842);
const browser = await chromium.launch(process.env.EXT_URL && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {});
const bridge = process.env.BRIDGE ? readFileSync(process.env.BRIDGE, 'utf8') : file('./bridge.js');
const errors = [], pages = {};
const step = (s) => console.log('✓', s);
const until = async (what, fn) => {
  for (const end = Date.now() + 8000; !(await fn()); ) {
    if (Date.now() > end) throw new Error(`Timed out: ${what}`);
    await new Promise((r) => setTimeout(r, 40));
  }
};
const PEOPLE = {
  gm: { connectionId: 'c-gm', id: 'u-gm', name: 'Greta', role: 'GM', color: '#c084fc' },
  fade: { connectionId: 'c-f', id: 'u-f', name: 'Finn', role: 'PLAYER', color: '#facc15' },
  moss: { connectionId: 'c-m', id: 'u-m', name: 'Mo', role: 'PLAYER', color: '#4ade80' },
};
async function join(who, { wrapped = [], settings = null, late = 0 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 380, height: 560 }, deviceScaleFactor: 2, locale: 'en-US' });
  const page = (pages[who] = await ctx.newPage());
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(`${who}: ${e}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${who}: ${m.text()}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.exposeFunction('relay', (kind, d) => { for (const [k, p] of Object.entries(pages)) if (k !== who) void p.evaluate(([kind, d]) => (kind === 'metadata' ? window.metadata(d) : window.arrive(d.channel, d.data, d.connectionId)), [kind, d]); });
  const enter = async () => {
    const q = new URLSearchParams({ ext: process.env.EXT_URL ?? 'http://localhost:4841', me: JSON.stringify(PEOPLE[who]), others: JSON.stringify(Object.values(PEOPLE).filter((p) => p !== PEOPLE[who])) });
    await page.goto(`http://localhost:4842/?${q}`);
    if (settings) { await page.addScriptTag({ content: bridge }); await page.evaluate((s) => document.dispatchEvent(new CustomEvent('Beyond20_Loaded', { detail: [s] })), settings); }
    await page.evaluate(([w, late]) => { window.wrapped = w; window.start(late); }, [wrapped, late]);
    await page.frameLocator('iframe.pop').getByRole('heading', { name: 'Roll Call' }).waitFor();
  };
  await enter();
  const f = page.frameLocator('iframe.pop');
  return {
    page, f, enter, run: (fn, arg) => page.evaluate(fn, arg),
    btn: (name) => f.getByRole('button', { name, exact: true }),
    rows: () => f.getByRole('listitem').filter({ has: page.locator('button[aria-expanded]') }).allInnerTexts().then((t) => t.map((x) => x.replace(/\s+/g, ' '))),
    roll: (name, change = {}) => page.evaluate((d) => document.dispatchEvent(new CustomEvent('Beyond20_RenderedRoll', { detail: [d] })), { ...cases[name], ...change }),
    shot: (name) => process.env.SHOTS && page.waitForTimeout(300).then(() => page.locator('iframe.pop').screenshot({ path: `${process.env.SHOTS}/${name}.png` })),
  };
}
const USUAL = { 'use-digital-dice': true, 'whisper-type': '0', 'discord-channels': [{ name: 'x', secret: 'TOPSECRET', active: true }] };
const expectRows = (who, what, test) => until(what, async () => test(await who.rows())).catch(async (e) => { throw new Error(`${e.message}. Saw ${JSON.stringify(await who.rows())}`); });

try {
  // Each person's browser extension finds different frames. The GM has no extension at all.
  const [gm, fade, moss] = await Promise.all([join('gm'), join('fade', { settings: USUAL }), join('moss', { settings: USUAL, wrapped: ['bg'] })]);
  await gm.f.getByText('Listening').waitFor();
  await fade.f.getByText('Live').waitFor();
  await moss.f.getByText('Live').waitFor();
  await gm.shot('empty');
  step('shows who is connected');

  await fade.roll('attackCrit');
  for (const p of [gm, fade, moss]) await expectRows(p, 'one row each', (r) => r.length === 1 && r[0] === 'Beneforte Rapier +5 CRIT 25 9 Piercing');
  await moss.roll('skill', { character: 'Moss' });
  for (const p of [gm, fade, moss]) await expectRows(p, 'second roll, once', (r) => r.length === 2 && r[0] === 'Investigation -1 5');
  await gm.f.getByRole('heading', { name: 'Moss' }).waitFor();
  step('one tidy row each, for everyone, whichever of our pages the extension finds');

  await fade.roll('skill'); await fade.roll('skill');
  await expectRows(gm, 'two alike', (r) => r.length === 4);
  step('two genuine identical rolls both count');

  await fade.roll('skillWhisper');
  await expectRows(gm, 'GM sees whisper', (r) => r[0] === 'Stealth +5 19');
  await expectRows(fade, 'roller sees whisper', (r) => r[0] === 'Stealth +5 19');
  await fade.roll('initiative');
  await expectRows(moss, 'initiative', (r) => r[0] === 'Initiative +2 22.14');
  assert.ok(!(await moss.rows()).some((r) => r.includes('Stealth')));
  await gm.btn('Whispers').click();
  await expectRows(gm, 'whisper filter', (r) => r.length === 1);
  await gm.btn('All').click();
  step('whispers reach only the roller and the GM; initiative is tidied');

  await fade.roll('attackOnly');
  await moss.roll('save', { character: 'Moss' });
  await fade.roll('damageOnly');
  await expectRows(gm, 'paired', (r) => r.length === 8 && r.includes('Beneforte Rapier +5 16 8 Piercing'));
  step('follow-up damage joins its attack with another player’s roll in between');

  await fade.roll('spellSave'); await fade.roll('hiddenMonster'); await fade.roll('versatile'); await fade.roll('healing');
  await expectRows(gm, 'spells', (r) => r.length === 12);
  await gm.shot('dark');
  await gm.f.getByRole('button', { name: /Spirit Guardians/ }).click();
  await gm.f.getByText('Protective spirits flit around you.').waitFor();
  await gm.f.getByText('3d8 (8, 3, 5) = 16').waitFor();
  await gm.f.getByRole('button', { name: /Spirit Guardians/ }).scrollIntoViewIfNeeded();
  await gm.shot('details');
  const everything = JSON.stringify([await fade.run(() => window.room.sent), await gm.run(() => window.room.sent)]);
  for (const secret of ['TOPSECRET', 'PRIVATE', 'Zarrgoth', 'dndbeyond.com']) assert.ok(!everything.includes(secret), secret);
  step('spell text opens on click, and nothing private leaves the browser');

  await gm.run(() => window.setTheme('LIGHT'));
  await gm.f.locator('html[data-mode="light"]').waitFor();
  await gm.shot('light');
  await gm.run(() => window.setTheme('DARK'));
  step('follows Owlbear’s light and dark themes');

  await moss.run(() => window.setOpen(false));
  await fade.roll('trait'); await fade.roll('custom');
  await fade.roll('skillWhisper');
  await until('badge', () => moss.run(() => window.room.badge === '2'));
  await moss.run(() => window.setOpen(true));
  await until('badge gone', () => moss.run(() => window.room.badge === undefined));
  await expectRows(moss, 'caught up', (r) => r[0] === 'Sneak Attack 3d4 9');
  step('counts unread rolls while closed, without giving away whispers');

  await gm.btn('Mini panel: latest roll only').click();
  await until('mini', () => gm.run(() => document.querySelector('.pop').style.height === '124px'));
  await expectRows(gm, 'latest only', (r) => r.length === 1 && r[0].startsWith('Stealth'));
  const spill = await gm.f.locator('main').evaluate((m) => m.scrollHeight - m.clientHeight);
  assert.ok(spill <= 0, `mini panel overflows by ${spill}px`);
  await gm.shot('mini');
  await gm.btn('Display settings').click();
  await until('drawer gets room', () => gm.run(() => document.querySelector('.pop').style.height === '420px'));
  await gm.f.getByRole('button', { name: 'Cozy' }).click();
  await until('cozy', () => gm.run(() => document.querySelector('.pop').style.height === '520px'));
  await gm.f.getByLabel('Pair attack and damage').uncheck();
  await gm.shot('settings');
  await gm.btn('Use these for the whole room').click();
  await gm.f.getByText('Saved.').waitFor();
  await until('room default reaches players', () => moss.run(() => document.querySelector('.pop').style.height === '520px'));
  await expectRows(moss, 'unpaired', (r) => r.some((x) => x.startsWith('Beneforte Rapier 9 Piercing')));
  await gm.btn('Done').click();
  await gm.shot('cozy');
  assert.equal(await moss.btn('Use these for the whole room').count(), 0);
  await moss.btn('Mini panel: latest roll only').click();
  await moss.btn('Display settings').click();
  await moss.btn('Reset mine').click();
  await until('back to the room’s', () => moss.run(() => document.querySelector('.pop').style.height === '520px'));
  await moss.btn('Done').click();
  step('mini, compact and cozy; the GM can set the room’s default and players can still choose');

  await fade.f.getByRole('button', { name: /Live/ }).click();
  await fade.f.getByText('digital dice are on').waitFor();
  await fade.shot('status');
  await fade.btn('Dismiss: Rolls also go to Discord').click();
  await fade.f.getByText('Rolls also go to Discord').waitFor({ state: 'detached' });
  await fade.btn('Done').click();
  await gm.f.getByRole('button', { name: /Listening/ }).click();
  await gm.shot('setup');
  await gm.btn('Done').click();
  step('connection notices are out of the log and stay dismissed');

  const had = (await fade.rows()).length;
  await fade.btn('Clear my log').click();
  await fade.f.getByText('No rolls yet').waitFor();
  assert.ok((await moss.rows()).length > 0);
  await fade.btn('Undo').click();
  await expectRows(fade, 'undone', (r) => r.length === had);
  await fade.enter();
  await expectRows(fade, 'survives a reload', (r) => r.length === had);
  step('clearing is yours alone, can be undone, and the log survives a reload');

  const count = (await gm.rows()).length;
  await gm.run(() => {
    window.arrive('io.github.e1984.roll-call/roll', { roll: { kind: 'check', title: '<img src=x onerror=alert(1)>', character: 'Greta', by: 'u-gm', player: 'Greta', dice: [{ total: 1 }] }, key: 'z' }, 'c-m');
    window.arrive('io.github.e1984.roll-call/roll', { roll: { kind: 'check', title: 'Ghost', dice: [] }, key: 'y' }, 'c-nobody');
    window.arrive('io.github.e1984.roll-call/own', { to: 'keeper', ask: 'clear' }, 'c-m');
    window.arrive('io.github.e1984.roll-call/own', { to: 'panel', log: [], fresh: true }, 'c-m');
  });
  await gm.f.getByText('<img src=x').waitFor();
  assert.equal((await gm.rows()).length, count + 1);
  await gm.run(() => window.setRole('PLAYER'));
  await expectRows(gm, 'no longer GM', (r) => !r.some((x) => x.startsWith('Stealth')));
  await fade.f.getByRole('button', { name: 'Compact' }).count();
  step('forged messages can’t run code, clear logs or appear without a real sender, and losing the GM role hides whispers');

  // Two tabs of the same person, and a hidden page that is slow to start
  PEOPLE.moss2 = { ...PEOPLE.moss, connectionId: 'c-m2' };
  await gm.run((p) => { others.push(p); }, PEOPLE.moss2);
  const tab = await join('moss2', { settings: USUAL, late: 600 });
  const n0 = (await gm.rows()).length;
  await Promise.all([moss.roll('death', { character: 'Moss' }), tab.roll('death', { character: 'Moss' })]);
  await expectRows(gm, 'one from two tabs', (r) => r.length === n0 + 1);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal((await gm.rows()).length, n0 + 1);
  await expectRows(tab, 'slow start still works', (r) => r[0] === 'Death Saving Throw NAT 20 20');
  step('the same roll from two tabs shows once, and an early roll isn’t lost');

  // Leveling up, and names too long for the panel
  const sheet = (classes, features, race = 'Tabaxi', level = String(Object.values(classes).reduce((x, l) => x + +l, 0))) => ({ request: { ...cases.skill.request, character: { ...cases.skill.request.character, level, race, classes, 'class-features': features } } });
  await fade.btn('Display settings').click();
  await fade.f.getByRole('button', { name: 'Compact' }).click();
  await fade.btn('Done').click();
  await fade.roll('skill', sheet({ Cleric: '6' }, ['Blessing of the Trickster']));
  const headings = () => fade.f.getByRole('heading', { level: 2 }).filter({ hasText: 'Fade' }).allInnerTexts();
  await until('level and subclass', async () => (await headings())[0]?.includes('Lvl 6 Tabaxi Trickery Cleric'));
  assert.ok((await headings()).every((h) => /6 (Tabaxi )?Trickery (Cleric|Clr)/.test(h)), `older headings follow: ${JSON.stringify(await headings())}`);
  await fade.roll('skillWhisper', { character: 'Bartholomew Thistlewick', ...sheet({ Rogue: '7' }, ['Mage Hand Legerdemain'], 'Half-Elf') });
  await fade.roll('skill', { character: 'Sir Reginald Fluffington III', ...sheet({ Fighter: '3', Rogue: '4' }, ['Improved Critical', 'Fast Hands'], 'Mountain Dwarf') });
  await fade.roll('save', { character: 'Grog', ...sheet({ Barbarian: '5' }, ['Path of the Berserker', 'Frenzy'], 'Goliath') });
  await until('all in', () => fade.f.getByRole('heading', { name: 'Grog' }).count());
  for (const size of ['Compact', 'Cozy', 'Mini']) {
    await fade.btn('Display settings').click();
    await fade.f.getByRole('button', { name: size, exact: true }).click();
    await fade.btn('Done').click();
    await fade.page.waitForTimeout(150);
    const cut = await fade.f.locator('h2 [title] > span').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    assert.deepEqual(cut, [], `${size} cuts text off`);
    await fade.shot(`names-${size.toLowerCase()}`);
  }
  step('headings follow a level-up, show the subclass and shorten long names to fit');

  // A very full log has to travel in several pieces
  for (let i = 0; i < 12; i++) await moss.roll('spellSave', { character: `C${i}`, description: `${i} ${'word '.repeat(900)}` });
  await until('all there', () => moss.f.getByRole('heading', { name: 'C11' }).count());
  const full = (await moss.rows()).length;
  await moss.enter();
  await expectRows(moss, 'big log reloads whole', (r) => r.length === full);
  step('a long log reloads whole');

  assert.deepEqual(errors, []);
  console.log('All good');
} catch (e) {
  for (const [k, p] of Object.entries(pages)) await p.screenshot({ path: `failure-${k}.png` }).catch(() => {});
  if (errors.length) console.error(errors);
  throw e;
} finally {
  await browser.close(); host.close(); await ext.close();
}
