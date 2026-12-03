/**
 * QA for the fictional exercise story (Exercise Sand Lattice), against a
 * running app (QA_BASE_URL, http://localhost:4173/ by default). A saved
 * project from before the exercise shipped gains it; Stories lists it; one
 * click plays it inside the exercise box with the simulated banner; units of
 * both sides move with the scene clock; captions change by chapter; a drag
 * takes the map and Play resumes; leaving the story turns the layer off.
 *
 * QA_SHOTS_DIR, when set, receives three screenshots (the card, the playing
 * story, a later chapter).
 */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(join(process.cwd(), 'package.json'));
const puppeteer = require('puppeteer');

const STORY_ID = 'gev:exercise-sand-lattice';
const SCENE_ID = 'exercise-sand-lattice';
const LAYER_ID = 'simulated-exercise';
const BOX = { west: 73.11, south: 27.19, east: 73.24, north: 27.31 };
const STORAGE_KEY = 'godsEyeView.sceneProject.v2';
const shotsDir = process.env.QA_SHOTS_DIR || '';
if (shotsDir) mkdirSync(shotsDir, { recursive: true });
const shot = async (page, name) => {
  if (!shotsDir) return;
  const path = join(shotsDir, `${name}.png`);
  await page.screenshot({ path });
  console.log(`  screenshot ${path}`);
};

const browser = await puppeteer.launch({
  headless: true,
  args: [
    '--no-sandbox',
    ...(process.platform === 'darwin'
      ? ['--use-angle=metal', '--enable-gpu']
      : [
          '--use-gl=angle',
          '--use-angle=swiftshader',
          '--enable-unsafe-swiftshader',
        ]),
  ],
});

const pageErrors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) =>
    pageErrors.push(String(error?.message ?? error)),
  );
  await page.setViewport({ width: 1440, height: 900 });
  const base = new URL(process.env.QA_BASE_URL || 'http://localhost:4173/');
  const home = new URL(base);
  home.searchParams.set('welcome', '0');
  home.hash =
    'v=2&lat=27.25&lon=73.175&alt=2500000&heading=0&pitch=-90&roll=0&style=normal&map=esri-imagery';

  const ready = () =>
    page.waitForFunction(() => window.__godsEyeView?.sceneDirector?.hasScene, {
      timeout: 120000,
    });

  // 1. A project saved before the exercise shipped: the shipped scenes less
  // the exercise and its install marker, plus a scene of the person's own.
  await page.goto(home.href, { waitUntil: 'domcontentloaded' });
  await ready();
  await page.evaluate(
    ({ key, sceneId }) => {
      const project = JSON.parse(
        JSON.stringify(window.__godsEyeView.sceneDirector._project),
      );
      const own = structuredClone(
        project.scenes.find(({ id }) => id !== sceneId),
      );
      own.id = 'qa-own-scene';
      own.title = 'QA own scene';
      project.scenes = project.scenes
        .filter(({ id }) => id !== sceneId)
        .concat(own);
      project.installedBuiltInSceneIds = (
        project.installedBuiltInSceneIds ?? []
      ).filter((id) => id !== sceneId);
      localStorage.setItem(key, JSON.stringify(project));
    },
    { key: STORAGE_KEY, sceneId: SCENE_ID },
  );
  const stories = new URL(home);
  stories.searchParams.set('stories', '');
  await page.goto(stories.href, { waitUntil: 'domcontentloaded' });
  await ready();
  const migrated = await page.evaluate(
    ({ key, sceneId }) => {
      const director = window.__godsEyeView.sceneDirector;
      const ids = director._project.scenes.map(({ id }) => id);
      const saved = JSON.parse(localStorage.getItem(key));
      return {
        has: director.hasScene(sceneId),
        own: ids.includes('qa-own-scene'),
        copies: ids.filter((id) => id === sceneId).length,
        saved: saved.scenes.filter(({ id }) => id === sceneId).length,
      };
    },
    { key: STORAGE_KEY, sceneId: SCENE_ID },
  );
  assert.deepEqual(migrated, { has: true, own: true, copies: 1, saved: 1 });
  console.log(
    'An old saved project gains the exercise once and keeps its own scene',
  );

  // 2. The card is listed in Stories.
  const cardSel = `#feed .card[data-id="${STORY_ID}"]`;
  await page.waitForSelector('#scrExplore', { visible: true, timeout: 60000 });
  await page.waitForFunction(
    (sel) => document.querySelector(sel)?.getClientRects().length > 0,
    { timeout: 30000 },
    cardSel,
  );
  const cardTitle = await page.$eval(`${cardSel} .c-title`, (el) =>
    el.textContent.trim(),
  );
  assert.equal(cardTitle, 'Exercise Sand Lattice (simulated)');
  await page.$eval(cardSel, (el) => el.scrollIntoView({ block: 'center' }));
  await new Promise((resolve) => setTimeout(resolve, 1500));
  await shot(page, '1-card');
  console.log(`The card "${cardTitle}" is visible in Stories`);

  const layerState = () =>
    page.evaluate((id) => {
      const gev = window.__godsEyeView;
      const layer = gev.dataManager.layers.get(id)?.module;
      return {
        enabled: gev.dataManager.isEnabled(id),
        setId: layer?.testing.setId() ?? null,
        clock: layer?.testing.clock() ?? null,
        units: layer?.testing.units() ?? [],
        grounds: layer?.testing.grounds() ?? null,
        count: layer?.getStats().count ?? 0,
      };
    }, LAYER_ID);
  const unitsAt = async (sec) => {
    await page.evaluate(
      (sceneId, t) =>
        new Promise((resolve) => {
          const director = window.__godsEyeView.sceneDirector;
          const off = director.subscribeSceneClock((s) => {
            if (s.sceneId === sceneId && s.sceneElapsedSec >= t) {
              off();
              resolve();
            }
          });
        }),
      SCENE_ID,
      sec,
    );
    return layerState();
  };

  // 3. One click plays it; the camera lands inside the exercise box.
  await page.click(`${cardSel} .thumb-play`);
  await page.waitForSelector('#scrStory', { visible: true, timeout: 30000 });
  const snap = () =>
    page.evaluate(
      () =>
        window.__godsEyeView.sceneDirector.getPlaybackTimingState().snapshot,
    );
  await page.waitForFunction(
    (sceneId) => {
      const s =
        window.__godsEyeView.sceneDirector.getPlaybackTimingState().snapshot;
      return s?.sceneId === sceneId && s.running;
    },
    { timeout: 90000 },
    SCENE_ID,
  );
  const at5 = await unitsAt(5);
  await unitsAt(6.5);
  const camera = await page.evaluate(() =>
    window.__godsEyeView.styleManager.getCameraState(),
  );
  const inBox = (p) =>
    p.lat >= BOX.south &&
    p.lat <= BOX.north &&
    p.lon >= BOX.west &&
    p.lon <= BOX.east;
  assert.ok(inBox(camera), `camera at ${camera.lat}, ${camera.lon}`);
  console.log(
    `One click lands the camera inside the box (${camera.lat.toFixed(4)}, ${camera.lon.toFixed(4)}, ${Math.round(camera.alt)} m)`,
  );

  // 4. The banner says it is simulated.
  const banner = await page.$eval('#ovSimulated', (el) => ({
    text: el.textContent.trim(),
    visible: el.getClientRects().length > 0,
  }));
  assert.equal(banner.visible, true);
  assert.equal(banner.text, 'Simulated exercise · fictional units and data');
  console.log(`The banner is visible: "${banner.text}"`);

  // 5. Units of both sides move with the scene clock (read at 5 s above).
  const at10 = await unitsAt(10);
  assert.equal(at5.enabled, true);
  assert.ok(at5.setId, 'the layer draws through the renderer');
  assert.ok(at10.count >= 4, `${at10.count} units drawn`);
  const before = new Map(at5.units.map((u) => [u.id, u]));
  const moved = at10.units.filter((u) => {
    const b = before.get(u.id);
    return b && (b.lat !== u.lat || b.lon !== u.lon);
  });
  const sides = [...new Set(moved.map((u) => u.side))].sort();
  assert.ok(moved.length >= 4, `${moved.length} units moved`);
  assert.deepEqual(sides, ['blue', 'red']);
  console.log(
    `${moved.length} of ${at10.units.length} units moved between ${at5.clock.t.toFixed(1)} s and ${at10.clock.t.toFixed(1)} s (sides: ${sides.join(', ')})`,
  );

  // 6. Terrain under the box.
  await page
    .waitForFunction(
      (id) =>
        window.__godsEyeView.dataManager.layers
          .get(id)
          ?.module.testing.grounds(),
      { timeout: 20000 },
      LAYER_ID,
    )
    .catch(() => {});
  const grounds = (await layerState()).grounds;
  if (grounds) {
    const heights = Object.values(grounds).flat().filter(Number.isFinite);
    console.log(
      `Terrain under the box: ${heights.length} heights, ${Math.min(...heights).toFixed(1)} to ${Math.max(...heights).toFixed(1)} m (ellipsoid)`,
    );
  } else {
    console.log(
      'Terrain under the box: NO HEIGHTS (flat ellipsoid; units at 4 m)',
    );
  }

  await page.waitForFunction(
    (sceneId) => {
      const s =
        window.__godsEyeView.sceneDirector.getPlaybackTimingState().snapshot;
      return s?.sceneId === sceneId && s.sceneElapsedSec >= 12;
    },
    { timeout: 30000 },
    SCENE_ID,
  );
  await shot(page, '2-playing');

  // The banner stays fully shown without any pointer input (opacity through
  // every ancestor; getClientRects alone would pass a faded banner).
  const bannerShown = () =>
    page.evaluate(() => {
      let el = document.querySelector('#ovSimulated');
      if (!el?.getClientRects().length) return 0;
      let opacity = 1;
      for (; el; el = el.parentElement) {
        const style = getComputedStyle(el);
        if (style.visibility === 'hidden' || style.display === 'none') return 0;
        opacity *= Number(style.opacity);
      }
      return opacity;
    });
  assert.equal(await bannerShown(), 1, 'the banner is fully opaque');
  // 7. Captions change between chapters.
  const caption = () =>
    page.evaluate(() => {
      const pg = document.querySelector('#ovChapter .pg');
      return {
        title: pg?.querySelector('.t')?.textContent.trim() ?? '',
        caption: pg?.querySelector('.c')?.textContent.trim() ?? '',
      };
    });
  const first = await caption();
  assert.match(
    first.caption,
    /fictional/i,
    'the first caption says it is fictional',
  );
  await page.waitForFunction(
    (sceneId) => {
      const s =
        window.__godsEyeView.sceneDirector.getPlaybackTimingState().snapshot;
      return (
        s?.sceneId === sceneId && s.shotIndex >= 1 && s.sceneElapsedSec >= 18
      );
    },
    { timeout: 30000 },
    SCENE_ID,
  );
  await page.waitForFunction(
    (was) =>
      document.querySelector('#ovChapter .pg .c')?.textContent.trim() !== was,
    { timeout: 10000 },
    first.caption,
  );
  const second = await caption();
  assert.ok(second.caption && second.caption !== first.caption);
  console.log(`Captions change: "${first.title}" -> "${second.title}"`);

  // 8. Taking the map. A chapter that holds still leaves the camera free:
  // a drag moves it while the story plays on, and the next chapter's flight
  // takes it back. A tap pauses; Play resumes from the paused moment.
  // A point where the globe's own canvas takes the press (no overlay on it).
  const [cx, cy] = await page.evaluate(() => {
    const canvas = [...document.querySelectorAll('canvas')].sort(
      (a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight,
    )[0];
    const r = canvas.getBoundingClientRect();
    for (const fy of [0.55, 0.45, 0.65, 0.35, 0.75])
      for (const fx of [0.55, 0.45, 0.65, 0.35, 0.75]) {
        const x = r.left + r.width * fx;
        const y = r.top + r.height * fy;
        if (document.elementFromPoint(x, y) === canvas) return [x, y];
      }
    throw new Error('no free point on the globe canvas');
  });
  const pose = () =>
    page.evaluate(() => window.__godsEyeView.styleManager.getCameraState());
  const held = await pose();
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 120, cy + 60, { steps: 12 });
  await page.mouse.up();
  await new Promise((resolve) => setTimeout(resolve, 800));
  const dragged = await pose();
  const draggedAt = (await snap()).sceneElapsedSec;
  assert.ok(
    Math.abs(dragged.lat - held.lat) > 1e-5 ||
      Math.abs(dragged.lon - held.lon) > 1e-5 ||
      Math.abs(dragged.heading - held.heading) > 1e-3,
    'the drag moved the camera',
  );
  const playingOn = await unitsAt(draggedAt + 1.5);
  assert.equal(
    playingOn.clock.moving,
    true,
    'the story plays on under the drag',
  );
  console.log(
    `A drag takes the map at ${draggedAt.toFixed(1)} s; the story and its units play on`,
  );

  await page.mouse.click(cx, cy);
  await page.waitForFunction(
    () => !window.__godsEyeView.sceneDirector.running,
    { timeout: 10000 },
  );
  await page.evaluate(() => window.__godsEyeView.sceneDirector.whenIdle());
  const paused = await layerState();
  const stoppedAt = paused.clock.t;
  assert.equal(paused.enabled, true, 'the units stay while paused');
  assert.equal(paused.clock.moving, false, 'and hold still');
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.equal(
    (await layerState()).clock.t,
    stoppedAt,
    'the scene clock holds',
  );
  console.log(`A tap pauses at ${stoppedAt.toFixed(1)} s; units held`);

  const resume = (await page.$('#btnBigPlay')) ? '#btnBigPlay' : '#tlPlay';
  await page.click(resume);
  await page.waitForFunction(
    (sceneId, t) => {
      const s =
        window.__godsEyeView.sceneDirector.getPlaybackTimingState().snapshot;
      return s?.sceneId === sceneId && s.running && s.sceneElapsedSec > t + 1;
    },
    { timeout: 30000 },
    SCENE_ID,
    stoppedAt,
  );
  const resumed = await snap();
  assert.ok(
    resumed.sceneElapsedSec < stoppedAt + 6,
    `resumed at ${resumed.sceneElapsedSec} s, not from the paused ${stoppedAt} s`,
  );
  assert.equal((await layerState()).clock.moving, true, 'units move again');
  console.log(
    `${resume} resumes the story (${resumed.sceneElapsedSec.toFixed(1)} s)`,
  );

  // 9. A later chapter.
  await page.waitForFunction(
    (sceneId) => {
      const s =
        window.__godsEyeView.sceneDirector.getPlaybackTimingState().snapshot;
      return (
        s?.sceneId === sceneId && s.shotIndex >= 2 && s.sceneElapsedSec >= 40
      );
    },
    { timeout: 60000 },
    SCENE_ID,
  );
  await unitsAt(41);
  const back = await pose();
  assert.ok(inBox(back), `camera back at ${back.lat}, ${back.lon}`);
  console.log('The next chapter takes the camera back inside the box');
  const third = await caption();
  assert.ok(third.caption && third.caption !== second.caption);
  await shot(page, '3-later-chapter');
  assert.equal(await bannerShown(), 1, 'the banner is still fully opaque');
  console.log('The banner stays fully opaque through the story');
  console.log(`A later chapter: "${third.title}"`);

  // 10. Leaving the story turns the layer and its banner off.
  await page.evaluate(() => history.back());
  await page.waitForSelector('#scrExplore', { visible: true, timeout: 30000 });
  await page.waitForFunction(
    (id) => !window.__godsEyeView.dataManager.isEnabled(id),
    { timeout: 30000 },
    LAYER_ID,
  );
  const left = await layerState();
  assert.equal(left.setId, null, 'nothing drawn after leaving');
  assert.equal(await page.$('#ovSimulated'), null, 'the banner is gone');
  console.log('Leaving the story turns the exercise layer and banner off');

  assert.deepEqual(pageErrors, [], 'page errors');
  console.log('0 page errors');
} finally {
  if (pageErrors.length) console.error('Page errors:', pageErrors);
  await browser.close();
}
