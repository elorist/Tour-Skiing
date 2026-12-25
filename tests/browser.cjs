const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { webkit, firefox } = require('playwright');
const serve = require('./server.cjs');
const tours = require('../docs/tours.json');

const front = '#stack .card:last-child';
const title = front + ' h1';
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('skinder:round:v1')));
const screenshot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({path: 'test-results/' + name + '.png', animations: 'disabled'});
};

async function drag(page, offset, dy = 0) {
  const box = await page.locator(front + ' .photo').boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height * .4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + offset, y + dy, { steps: 12 });
  await page.mouse.up();
}

async function turn(page, action) {
  const before = await saved(page);
  await action();
  const after = before.choices.length + 1;
  if (after === 10) await page.waitForSelector('#results-title');
  else await page.locator(front + ' .position').filter({ hasText: (after + 1) + ' / 10' }).waitFor();
  assert.equal((await saved(page)).choices.length, after);
}

async function play(page, engine) {
  await page.locator(title).waitFor();
  const $ = sel => page.locator(front + ' ' + sel);
  await page.waitForFunction(() => document.querySelector('#stack .card:last-child .hero').naturalWidth > 0);
  assert.match(await $('h1').innerText(), /Velvet Ridge/);
  await screenshot(page, engine + '-desktop');
  assert.equal(await page.locator('#undo').isDisabled(), true);
  await page.click('#matches');
  assert.equal(await page.innerText('#results-title'), 'No matches yet');
  await page.click('#continue');
  await page.click('#help');
  await page.locator('#guide[open]').waitFor();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  assert.equal((await saved(page)).choices.length, 0);

  await $('.next').click({position:{x:50,y:110}});
  assert.match(await $('.hero').getAttribute('src'), /-2.webp/);
  await $('.expand').click();
  await page.keyboard.press('ArrowRight');
  const displayed = await page.locator('#viewer img').evaluate(async img => {
    await img.decode();
    return {src: img.src, alt: img.alt};
  });
  assert.match(displayed.src, /-3\.webp/);
  assert.equal(displayed.alt, tours[0].photos[2].alt);
  assert.equal(await page.getAttribute('#viewer .photo-source','href'), tours[0].photos[2].source);
  await page.click('#viewer .close');
  await $('.next').click();
  assert.match(await $('.hero').getAttribute('src'), /-1.webp/);
  await $('.risk').click();
  await page.locator('#danger[open]').waitFor();
  assert.match(await page.innerText('#danger .selected'), /Moderate/);
  await screenshot(page, engine + '-risk');
  await page.keyboard.press('Escape');
  await $('.open-profile').click();
  await page.waitForFunction(() => document.querySelector('#stack .card:last-child .scroll').scrollTop > 100);
  await page.waitForTimeout(500);
  await screenshot(page, engine + '-profile');
  await $('.to-top').click();
  await page.waitForFunction(() => !document.querySelector('#stack .card:last-child .scroll').scrollTop);
  await drag(page, 26, 3);
  assert.equal((await saved(page)).choices.length, 0);
  assert.match(await $('.hero').getAttribute('src'), /-1.webp/);
  await turn(page, () => drag(page, 190, 18));
  assert.deepEqual((await saved(page)).choices, [true]);
  await page.click('#undo');
  assert.deepEqual((await saved(page)).choices, []);
  await turn(page, () => page.click('#like'));
  await turn(page, () => drag(page, -185, -5));
  assert.deepEqual((await saved(page)).choices, [true,false]);
  const savedRound = await saved(page);
  await page.reload();
  await page.locator(title).waitFor();
  assert.deepEqual(await saved(page), savedRound);
  await page.click('#matches');
  assert.equal(await page.locator('[data-match]').count(), 1);
  await page.click('[data-match]');
  await page.locator('#review[open]').waitFor();
  await page.click('#review .expand');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#review').isVisible(), true);
  await page.click('#review > .close');
  await page.click('#continue');
  for (let i=2; i<10; ++i) {
    await turn(page, () => page.keyboard.press(i % 2 ? 'ArrowLeft':'ArrowRight'));
  }
  const done = await saved(page);
  const expected = done.deck.filter((id, i) => done.choices[i]);
  assert.equal(expected.length, 5);
  assert.deepEqual(await page.locator('[data-match]').evaluateAll(items => items.map(b => b.dataset.match)), expected);
  await screenshot(page, engine + '-summary');
  await page.reload();
  await page.locator('#results-title').waitFor();
  await page.click('#undo-final');
  assert.equal((await saved(page)).choices.length, 9);
  await turn(page, () => page.click('#like'));
  assert.equal(await page.locator('[data-match]').count(), 6);
  await page.click('#continue');
  const next = await saved(page);
  assert.notEqual(next.deck[0], savedRound.deck[0]);
  assert.deepEqual(next.choices, []);
  console.log(engine, 'passed galleries, dialogs, drag, undo, buttons, keyboard, reload, review and replay');
}

async function galleries(page, engine) {
  // Seed saved decks to cover every photo, even when a tour is left out of a random round.
  for (let i=0; i<tours.length; i++) {
    if (i % 10 === 0) {
      const deck = [...tours.slice(i), ...tours.slice(0, i)].slice(0, 10).map(t => t.id);
      await page.evaluate(deck => localStorage.setItem('skinder:round:v1',
        JSON.stringify({deck, choices:[]})), deck);
      await page.reload();
    }
    const tour = tours[i];
    const hero = page.locator(front + ' .hero');
    await hero.waitFor();
    assert.equal(await page.getAttribute('#stack', 'data-tour'), tour.id);
    await hero.evaluate(img => img.decode());
    assert.equal(await hero.getAttribute('alt'), tour.photos[0].alt);
    await screenshot(page, engine + '-cover-' + tour.id);
    await page.tap(front + ' .expand');
    for (const [j, photo] of tour.photos.entries()) {
      if (j) await page.tap('#viewer .view-next');
      const viewer = page.locator('#viewer');
      const img = viewer.locator('img');
      await img.evaluate(el => el.decode());
      assert.equal(await img.getAttribute('alt'), photo.alt);
      assert.equal(await hero.getAttribute('alt'), photo.alt);
      assert.equal(await viewer.locator('.photo-source').getAttribute('href'), photo.source);
      assert.equal(await viewer.locator('.photo-license').getAttribute('href'), photo.licenseUrl);
      const caption = await viewer.locator('figcaption').boundingBox();
      assert.ok(caption.y + caption.height <= page.viewportSize().height + 1, 'Visible credit for ' + photo.title);
      if (i === 0 || (tour.id === 'fjord' && j === 1)) {
        await screenshot(page, engine + '-viewer-' + tour.id + '-' + j);
      }
    }
    await page.tap('#viewer .close');
    await page.tap(front + ' .open-profile');
    await page.tap(front + ' .credits summary');
    const credits = page.locator(front + ' .credits[open] .photo-source');
    assert.deepEqual(await credits.evaluateAll(links => links.map(a => a.href)), tour.photos.map(p => p.source));
    if (i === 0) await screenshot(page, engine + '-credits');
    await turn(page, () => page.tap('#pass'));
  }
  console.log(engine, 'passed every tour, image, caption and photo credit');
}

async function mobile(browser, engine, url, errors) {
  const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, reducedMotion:'reduce'});
  page.setDefaultTimeout(20000);
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(url);
    await page.locator(title).waitFor();
    for (const [width, height] of [[390,844],[320,568],[667,375],[430,932],[375,667],[360,740]]) {
      await page.setViewportSize({width,height});
      await screenshot(page, engine + '-' + width);
      const box = await page.locator('#like').boundingBox();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 1, `${width}: horizontal overflow by ${overflow}px`);
      assert.ok(box.y + box.height <= height + 1, `${width}: controls below fold`);
    }
    await page.setViewportSize({width:390,height:844});
    await page.tap(front + ' .next');
    assert.match(await page.getAttribute(front + ' .hero','src'), /-2.webp/);
    await page.tap(front + ' .open-profile');
    await screenshot(page, engine + '-mobile-detail');
    for (const id of ['#pass', '#like']) {
      const expected = id === '#like' ? 10 : 0;
      for(let i=0;i<10;i++) await turn(page, () => page.tap(id));
      assert.equal(await page.locator('[data-match]').count(), expected);
      await screenshot(page, engine + '-matches-' + expected);
      await page.tap('#continue');
    }
    console.log(engine, 'passed phone and landscape layouts, touch controls, all-pass and all-like rounds');
    await galleries(page, engine);
  } catch (error) {
    await screenshot(page, engine + '-mobile-failure');
    throw error;
  } finally {await page.close();}
}

async function run(browserType, url) {
  const engine = browserType.name();
  const errors = [];
  const browser = await browserType.launch({headless:true, timeout:25000});
  console.log(engine, browser.version());
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    page.setDefaultTimeout(20000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => {if(r.status()>=400) errors.push(r.status()+' '+r.url());});
    await page.goto(url);
    try {
      await play(page, engine);
    } catch (err) {
      await screenshot(page, engine + '-failure');
      console.error(errors);
      throw err;
    }
    await mobile(browser, engine, url, errors);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

async function main() {
  await fs.mkdir('test-results', {recursive:true});
  const {server, url} = await serve();
  try {
    for (const engine of [webkit, firefox]) {
      try { await run(engine, url); }
      catch (error) {
        console.error(error);
        process.exitCode = 1;
      }
    }
  } finally {
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
