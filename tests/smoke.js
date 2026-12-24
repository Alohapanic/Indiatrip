#!/usr/bin/env node
// Smoke test of the main flows. Serve the repo first:  python3 -m http.server 8123
// then:  node tests/smoke.js        (exit code 1 on any failure)
// External services (GitHub API, weather, place search, fonts, rates) are mocked.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BASE = process.env.BASE || 'http://localhost:8123/';
let failures = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) failures++; };

function freshTrip() {
  const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'trip.json'), 'utf8'));
  delete t.vault; delete t.inbox; delete t.inboxKey;
  return t;
}

async function newPage(browser, { github = null, time = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kolkata' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await ctx.route(/fonts\.googleapis|fonts\.gstatic|photon\.komoot|geocoding-api\.open-meteo/, (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  await ctx.route(/\/\/api\.open-meteo\.com/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ daily: { time: ['x'], temperature_2m_max: [32], temperature_2m_min: [24], precipitation_probability_max: [10], weather_code: [2] } }) }));
  await ctx.route(/open\.er-api\.com/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ rates: { INR: 56, LKR: 198 } }) }));
  if (github) {
    await ctx.route(/api\.github\.com/, async (r) => {
      const q = r.request();
      if (github.offline) return r.abort('internetdisconnected');
      if (q.method() === 'GET') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ sha: github.sha, content: Buffer.from(JSON.stringify(github.file)).toString('base64') }) });
      const body = JSON.parse(q.postData());
      if (github.conflictOnce) { github.conflictOnce = false; github.sha += 'c'; return r.fulfill({ status: 409, body: '{}' }); }
      if (body.sha !== github.sha) return r.fulfill({ status: 409, body: '{}' });
      github.file = JSON.parse(Buffer.from(body.content, 'base64').toString('utf8'));
      github.sha += 'p'; github.puts++;
      return r.fulfill({ contentType: 'application/json', body: '{}' });
    });
  } else {
    await ctx.route(/trip\.json/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(freshTrip()) }));
  }
  if (time) await page.clock.install({ time: new Date(time) });
  return { ctx, page };
}

async function connect(page) {
  await page.goto(BASE + '?edit');
  await page.evaluate(() => localStorage.setItem('indiatrip.cfg', JSON.stringify({ token: 'TEST', owner: 'Alohapanic', repo: 'Indiatrip', branch: 'main', path: 'trip.json' })));
}

(async () => {
  const browser = await chromium.launch();

  console.log('Overview and day timeline');
  {
    const { ctx, page } = await newPage(browser, { time: '2026-12-19T03:30:00Z' });
    await page.goto(BASE + '?edit#/');
    await page.waitForSelector('.grid');
    ok((await page.$$('a.cell')).length === 27, '27 trip days in the calendar');
    ok(!(await page.$('.hero .sync')) && !!(await page.$('main > .foot .sync')), 'save badge in the footer, not the hero');
    await page.goto(BASE + '#/day/2026-12-19');
    await page.waitForSelector('.timeline');
    ok(!!(await page.$('.day-big')), 'large left-aligned date header');
    ok((await page.textContent('.panel')).length > 10, 'Up next panel rendered');
    ok((await page.$$('.tl-item')).length >= 1, 'timeline has plans');
    await page.goto(BASE + '?edit#/day/2026-12-25'); await page.waitForSelector('.timeline');
    const morning = await page.$$eval('.tl > li', (lis) => { const out = []; let on = false; lis.forEach((li) => { if (li.classList.contains('tl-section')) on = li.classList.contains('slot-morning'); else if (on && li.classList.contains('tl-item')) out.push(li.querySelector('.item-time').textContent.trim()); }); return out; });
    ok(morning.length < 2 || morning.every((t, i) => !i || !/^\d/.test(t) || !/^\d/.test(morning[i - 1]) || morning[i - 1] <= t), 'plans shown in time order', morning.join(' '));
    ok(page.errors.length === 0, 'no page errors ' + page.errors.join(' | '));
    await ctx.close();
  }

  console.log('Editing (this device only)');
  {
    // Fixed clock before the trip, so the panel shows the highlight rather than "Up next".
    const { ctx, page } = await newPage(browser, { time: '2026-12-01T03:30:00Z' });
    await page.goto(BASE + '?edit#/day/2026-12-20');
    await page.waitForSelector('.timeline');
    await page.click('.tl-add');
    await page.click('.slot-pick label:has(input[value=evening])');
    await page.fill('form[data-form=add] [name=text]', 'Smoke test dinner');
    await page.fill('form[data-form=add] [name=time]', '19:30');
    await page.press('form[data-form=add] [name=text]', 'Enter');
    await page.click('[data-action=add-cancel]');
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('indiatrip.local'))).data.days['2026-12-20'];
    ok(saved.evening.some((i) => i.text === 'Smoke test dinner' && i.time === '19:30'), 'added a plan via the slot picker');
    // edit the plan and move it to the afternoon
    await page.click('.tl-item:has-text("Smoke test dinner") [data-action=item-edit]');
    ok(await page.isChecked('form[data-form=edit] .slot-pick input[value=evening]'), 'edit form shows the plan\'s slot');
    await page.click('form[data-form=edit] .slot-pick label:has(input[value=afternoon])');
    await page.click('form[data-form=edit] button.primary'); await page.waitForTimeout(300);
    const moved = JSON.parse(await page.evaluate(() => localStorage.getItem('indiatrip.local'))).data.days['2026-12-20'];
    ok(moved.afternoon.some((i) => i.text === 'Smoke test dinner') && !moved.evening.some((i) => i.text === 'Smoke test dinner'), 'edit moves a plan to another slot');
    await page.click('.tl-item:has-text("Smoke test dinner") [data-action=item-edit]');
    await page.click('form[data-form=edit] .slot-pick label:has(input[value=evening])');
    await page.click('form[data-form=edit] button.primary'); await page.waitForTimeout(300);
    // star by tapping the dot
    await page.locator('.tl-item', { hasText: 'Smoke test dinner' }).locator('.tl-dot').click();
    await page.waitForTimeout(1200);
    ok((await page.textContent('.panel-title')).includes('Smoke test dinner'), 'tapping a dot makes it the highlight');
    // two-tap delete
    await page.locator('.tl-item', { hasText: 'Smoke test dinner' }).locator('.item-text').click();
    await page.click('[data-action=item-delete]');
    ok(!!(await page.$('form[data-form=edit]')), 'first delete tap only asks "Delete?"');
    await page.click('[data-action=item-delete]');
    await page.waitForTimeout(500);
    ok(!(await page.$('.tl-item:has-text("Smoke test dinner")')), 'second tap deletes');
    await ctx.close();
  }

  console.log('GitHub saving, conflict retry and the Not saved alert');
  {
    const gh = { file: freshTrip(), sha: 's0', puts: 0, conflictOnce: true, offline: false };
    const { ctx, page } = await newPage(browser, { github: gh });
    await connect(page);
    await page.goto(BASE + '?edit#/day/2026-12-21'); await page.reload();
    await page.waitForSelector('.sync.ok');
    await page.click('.tl-add');
    await page.fill('form[data-form=add] [name=text]', 'Saved to GitHub');
    await page.press('form[data-form=add] [name=text]', 'Enter');
    await page.click('[data-action=add-cancel]');
    await page.waitForSelector('.sync.ok');
    const all = (d) => ['morning', 'afternoon', 'evening'].flatMap((s) => (d[s] || []).map((i) => i.text));
    ok(all(gh.file.days['2026-12-21']).includes('Saved to GitHub'), 'plan saved to GitHub after a 409 retry');
    gh.offline = true;
    await page.click('.tl-add');
    await page.fill('form[data-form=add] [name=text]', 'Offline plan');
    await page.press('form[data-form=add] [name=text]', 'Enter');
    await page.click('[data-action=add-cancel]');
    await page.waitForSelector('#save-alert:not([hidden])', { timeout: 5000 });
    ok(true, '"Not saved" alert appears when GitHub is unreachable');
    gh.offline = false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForSelector('.sync.ok', { timeout: 8000 });
    ok(all(gh.file.days['2026-12-21']).filter((t) => t === 'Offline plan').length === 1, 'auto-retry saves it exactly once');
    await ctx.close();
  }

  console.log('Expenses: setup, cost, letterbox');
  {
    const gh = { file: freshTrip(), sha: 's0', puts: 0, conflictOnce: false, offline: false };
    const { ctx, page } = await newPage(browser, { github: gh });
    await connect(page);
    await page.goto(BASE + '?edit#/spend'); await page.reload();
    await page.waitForSelector('form[data-form=pass-set]');
    await page.fill('[name=pass]', 'smoke123'); await page.fill('[name=pass2]', 'smoke123');
    await page.click('form[data-form=pass-set] button');
    await page.waitForSelector('.sync.ok');
    await page.reload(); await page.waitForTimeout(2500);
    ok(!!gh.file.vault && !!gh.file.inboxKey, 'vault and letterbox key created');
    await page.goto(BASE + '#/day/2026-12-22'); await page.waitForSelector('.timeline');
    await page.click('.add-row [data-action=qa-open]'); await page.waitForSelector('form.qa-sheet');
    ok(await page.isChecked('.qa-days input[value="2026-12-22"]') && (await page.textContent('.qa-save')).includes('Tue 22 Dec'), 'day page opens the shared sheet on that day');
    ok(!(await page.$('.sp-fab')), 'no floating + on the day page');
    await page.fill('.qa-sheet [name=text]', 'Smoke sweets');
    await page.fill('.qa-sheet [name=amt]', '777');
    await page.click('.qa-save');
    await page.waitForSelector('.sync.ok'); await page.waitForTimeout(300);
    ok(!/777|Smoke sweets/.test(JSON.stringify(gh.file)), 'no plaintext amounts in trip.json');
    // edit the spend: same sheet, filled in; change name, amount, category and move it to another day
    await page.click('.extra-edit:has-text("Smoke sweets")'); await page.waitForSelector('form.qa-sheet');
    ok((await page.inputValue('.qa-sheet [name=amt]')) === '777' && await page.isChecked('.qa-days input[value="2026-12-22"]'), 'edit opens the sheet filled in on its day');
    await page.fill('.qa-sheet [name=text]', 'Smoke halwa');
    await page.fill('.qa-sheet [name=amt]', '888');
    await page.click('.qa-cats label:has(input[value=gifts])');
    await page.click('.qa-days label:has(input[value="2026-12-23"])');
    ok((await page.textContent('.qa-save')).includes('Wed 23 Dec'), 'Save button names the new day');
    await page.click('.qa-save'); await page.waitForSelector('.sync.ok'); await page.waitForTimeout(300);
    ok(!(await page.$('.extras')) || !(await page.textContent('.extras')).includes('Smoke'), 'spend left the old day');
    await page.goto(BASE + '#/day/2026-12-23'); await page.waitForSelector('.timeline');
    const row = await page.textContent('.extras');
    ok(row.includes('Smoke halwa') && row.includes('888') && (await page.$$('.extra-row')).length === 1, 'spend moved to the new day with its changes');
    ok(!/888|Smoke halwa/.test(JSON.stringify(gh.file)), 'edited spend stays encrypted');
    // quick add from the Spend page: + button, pick a day, amount, guessed category
    await page.goto(BASE + '#/spend'); await page.waitForSelector('.sp-fab');
    await page.click('.sp-fab'); await page.waitForSelector('form.qa-sheet');
    await page.click('.qa-days label:has(input[value="2026-12-21"])');
    await page.fill('.qa-sheet [name=amt]', '120');
    await page.fill('.qa-sheet [name=text]', 'Auto to Lulu');
    ok((await page.textContent('.qa-save')).includes('Mon 21 Dec') && (await page.textContent('.qa-save')).includes('120'), 'Add button names the day and amount');
    ok(await page.isChecked('.qa-cats input[value=transport]'), 'category guessed from the words');
    await page.click('.qa-save'); await page.waitForSelector('.sync.ok'); await page.waitForTimeout(300);
    ok(!(await page.$('form.qa-sheet')) && (await page.textContent('.sp-details')).includes('Auto to Lulu'), 'quick add saved to the picked day');
    ok(!/Auto to Lulu/.test(JSON.stringify(gh.file)), 'quick-added spend stays encrypted');
    // letterbox round trip
    const tmp = path.join(require('os').tmpdir(), 'smoke-trip.json');
    const costs = path.join(require('os').tmpdir(), 'smoke-costs.json');
    fs.writeFileSync(tmp, JSON.stringify(gh.file));
    fs.writeFileSync(costs, JSON.stringify([{ day: 'pre', text: 'Smoke gift', amt: 55, cur: 'AUD', cat: 'gifts' }]));
    execFileSync('node', [path.join(ROOT, 'tools/post-costs.js'), tmp, costs]);
    gh.file = JSON.parse(fs.readFileSync(tmp, 'utf8')); gh.sha += 'L';
    await page.reload(); await page.waitForTimeout(3500);
    ok(!(gh.file.inbox && gh.file.inbox.length), 'phone opened and emptied the letterbox');
    await page.goto(BASE + '#/spend'); await page.waitForSelector('.spend-total');
    ok((await page.textContent('[aria-label="Before the trip"]')).includes('Smoke gift'), 'letterbox cost shown under Before the trip');
    await ctx.close();
  }

  console.log('View-only mode');
  {
    const { ctx, page } = await newPage(browser);
    await page.goto(BASE + '?view#/day/2026-12-19');
    await page.waitForSelector('.timeline');
    const visible = async (s) => { const el = await page.$(s); return el ? el.isVisible() : false; };
    ok(!(await visible('.tl-add')) && !(await visible('.spend-chip')), 'no add button or expenses');
    await page.locator('.tl-item .item-text').first().click({ force: true });
    ok(!(await page.$('form[data-form=edit]')), 'tapping a plan does not open edit');
    await page.goto(BASE + '?edit#/day/2026-12-19'); await page.waitForSelector('.timeline');
    ok(await visible('.tl-add'), '?edit switches the device back');
    await ctx.close();
  }

  await browser.close();
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
  process.exit(failures ? 1 : 0);
})();
