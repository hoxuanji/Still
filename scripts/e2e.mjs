import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createRequestHandler } from './server.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

function loadPlaywright() {
  const candidates = [
    'playwright',
    'playwright-core',
    '/opt/homebrew/lib/node_modules/@playwright/cli/node_modules/playwright-core',
  ];
  for (const mod of candidates) {
    try {
      return require(mod);
    } catch {
      // Try next location
    }
  }
  throw new Error('Playwright not found. Install playwright or playwright-core to run browser E2E tests.');
}

const { chromium, webkit } = loadPlaywright();

async function getLiveAudioState(page) {
  return page.evaluate(() => {
    const a = window.__e2eAnalyser;
    const ac = window.__e2eAudioCtx;
    let rms = 0;
    let peak = 0;
    if (a && ac && ac.state === 'running') {
      const buf = new Float32Array(a.fftSize);
      a.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        sum += buf[i] * buf[i];
        if (Math.abs(buf[i]) > peak) peak = Math.abs(buf[i]);
      }
      rms = Math.sqrt(sum / buf.length);
    }
    return {
      ctxCount: window.__e2eCtxCount || 0,
      state: ac ? ac.state : null,
      rms: Number(rms.toFixed(5)),
      peak: Number(peak.toFixed(5)),
      dataPaused: document.documentElement.getAttribute('data-audio-paused'),
      dataMuted: document.documentElement.getAttribute('data-muted'),
      dataRunning: document.documentElement.getAttribute('data-running'),
    };
  });
}

async function runSuite(engineName, browserType, baseUrl) {
  console.log(`\n▶ Running real-user E2E suite in ${engineName}...`);
  const browser = await browserType.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.addInitScript(() => {
    window.__e2eCtxCount = 0;
    const OrigAC = window.AudioContext || window.webkitAudioContext;
    class InstrumentedAC extends OrigAC {
      constructor(...args) {
        super(...args);
        window.__e2eCtxCount++;
        window.__e2eAudioCtx = this;
      }
      createAnalyser() {
        const an = super.createAnalyser();
        window.__e2eAnalyser = an;
        return an;
      }
    }
    window.AudioContext = InstrumentedAC;
    if (window.webkitAudioContext) window.webkitAudioContext = InstrumentedAC;
  });

  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' });

    // ------------------------------------------------------------------
    // 1. Multi-channel audio mixing stability (no resets, no clipping)
    // ------------------------------------------------------------------
    const toggles = page.locator('.channel-toggle');
    const sliders = page.locator('#channels .channel-slider');

    await toggles.nth(0).click(); // Rain 48%
    await toggles.nth(2).click(); // Wind 36%
    await toggles.nth(3).click(); // Waves 44%
    await toggles.nth(5).click(); // Hearth 40%
    await page.waitForTimeout(300);

    // Drag Rain & Waves sliders with real pointer events
    for (const idx of [0, 3]) {
      const box = await sliders.nth(idx).boundingBox();
      await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2);
      await page.mouse.down();
      for (const frac of [0.4, 0.55, 0.7]) {
        await page.mouse.move(box.x + box.width * frac, box.y + box.height / 2);
        await page.waitForTimeout(20);
      }
      await page.mouse.up();
    }
    await page.waitForTimeout(250);

    const mixAudio = await getLiveAudioState(page);
    assert.equal(mixAudio.ctxCount, 1, 'Expected exactly one AudioContext across multi-channel mixing');
    assert.equal(mixAudio.state, 'running');
    assert.ok(mixAudio.rms > 0.002, `Expected audible multi-channel RMS, got ${mixAudio.rms}`);
    assert.equal(await page.textContent('#active-badge'), '4');

    // Verify all 4 channels retained their values and did not reset
    const vals = await page.locator('.channel-val').allTextContents();
    assert.ok(parseInt(vals[0], 10) >= 55, `Rain should stay elevated, got ${vals[0]}`);
    assert.equal(vals[2], '36%');
    assert.ok(parseInt(vals[3], 10) >= 55, `Waves should stay elevated, got ${vals[3]}`);
    assert.equal(vals[5], '40%');

    // Offline PCM check: maxed 8-channel + Audio Lab mix has ZERO clipping and ZERO NaNs
    const pcmAudit = await page.evaluate(async () => {
      const mod = await import('./src/audio.js');
      const origAC = window.AudioContext;
      const origWAC = window.webkitAudioContext;
      const sr = 48000;
      const offline = new OfflineAudioContext(2, sr * 8, sr);
      window.AudioContext = function () { return offline; };
      window.webkitAudioContext = window.AudioContext;

      const eng = new mod.SoundscapeEngine();
      for (const id of ['rain', 'thunder', 'wind', 'waves', 'brown', 'hearth', 'drone', 'chimes']) {
        eng.setLevel(id, 1.0);
      }
      eng.setMasterVolume(1.0);
      eng.setStudio({
        eqLow: 8,
        eqMid: 6,
        eqHigh: 6,
        space: 100,
        width: 150,
        maskMode: 'office',
        maskLevel: 100,
        binauralMode: 'alpha',
        binauralLevel: 100,
        pulseMode: 'alpha',
      });
      window.AudioContext = origAC;
      window.webkitAudioContext = origWAC;

      const rendered = await offline.startRendering();
      const L = rendered.getChannelData(0);
      const R = rendered.getChannelData(1);
      let peak = 0;
      let clips = 0;
      let nans = 0;
      for (let i = 0; i < L.length; i++) {
        if (Number.isNaN(L[i]) || Number.isNaN(R[i])) nans++;
        const aL = Math.abs(L[i]);
        const aR = Math.abs(R[i]);
        if (aL >= 0.99 || aR >= 0.99) clips++;
        if (aL > peak) peak = aL;
        if (aR > peak) peak = aR;
      }
      return { peak: Number(peak.toFixed(4)), clips, nans };
    });
    assert.equal(pcmAudit.nans, 0, 'Audio must never produce NaNs');
    assert.equal(pcmAudit.clips, 0, `Maxed multi-channel mix must not clip (peak=${pcmAudit.peak})`);
    assert.ok(pcmAudit.peak < 0.99 && pcmAudit.peak > 0.1, `Expected healthy limited peak, got ${pcmAudit.peak}`);
    console.log(`  ✓ Multi-channel mixing stable & clip-free (rms=${mixAudio.rms}, maxPeak=${pcmAudit.peak})`);

    // ------------------------------------------------------------------
    // 2. Typing the timer directly + blur-commit + validation
    // ------------------------------------------------------------------
    await page.click('#time-display');
    assert.equal(await page.isVisible('#time-input'), true, 'Time input should appear on click');
    await page.fill('#time-input', '45');
    await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#time-display'), '45:00');
    assert.equal(await page.isVisible('#time-input'), false);

    // Type MM:SS format
    await page.click('#time-display');
    await page.fill('#time-input', '15:30');
    await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#time-display'), '15:30');

    // Type natural unit format (1h 15m)
    await page.click('#time-display');
    await page.fill('#time-input', '1h 15m');
    await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#time-display'), '75:00');

    // Escape cancels edit without mutating timer
    await page.click('#time-display');
    await page.fill('#time-input', '99');
    await page.keyboard.press('Escape');
    assert.equal(await page.textContent('#time-display'), '75:00');

    // Invalid input reverts cleanly
    await page.click('#time-display');
    await page.fill('#time-input', 'not-a-time');
    await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#time-display'), '75:00');

    // Over-max value clamps to 120:00
    await page.click('#time-display');
    await page.fill('#time-input', '240');
    await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#time-display'), '120:00');
    console.log('  ✓ Inline timer typing (minutes, MM:SS, units, Escape, validation, clamping)');

    // ------------------------------------------------------------------
    // 3. Pause & Reset stop audio completely, Resume/Start restores mix!
    // ------------------------------------------------------------------
    // Start timer
    await page.click('#toggle-btn');
    await page.waitForTimeout(300);
    const runningAudio = await getLiveAudioState(page);
    assert.equal(runningAudio.dataRunning, 'true');
    assert.equal(runningAudio.state, 'running');
    assert.equal(runningAudio.dataPaused, 'false');
    assert.ok(runningAudio.rms > 0.002, 'Audio should play while timer runs');

    // Cannot open time editor while running (button is aria-disabled="true")
    assert.equal(await page.getAttribute('#time-display', 'aria-disabled'), 'true');
    await page.click('#time-display', { force: true });
    assert.equal(await page.isVisible('#time-input'), false, 'Time input must not open while running');

    // PAUSE timer -> audio MUST stop!
    await page.click('#toggle-btn');
    await page.waitForTimeout(450);
    const pausedAudio = await getLiveAudioState(page);
    assert.equal(pausedAudio.dataRunning, 'false');
    assert.equal(pausedAudio.dataPaused, 'true');
    assert.equal(pausedAudio.state, 'suspended', 'AudioContext should suspend after Pause fade-out');
    assert.equal(pausedAudio.rms, 0, `Audio must be silent when paused, got rms=${pausedAudio.rms}`);
    assert.equal(await page.textContent('#active-badge'), '4', 'Channel mix levels must stay preserved on Pause');
    assert.equal(await page.isVisible('#resume-audio-btn'), false, 'Autoplay unlock pill must stay hidden on user Pause');

    // Tuning soundscapes (channel toggle, slider, scene chip, Audio Lab) while PAUSED must keep audio paused & synced!
    await toggles.nth(4).click(); // toggle Brown ON while paused
    const pausedSliderBox = await sliders.nth(0).boundingBox();
    await page.mouse.click(pausedSliderBox.x + pausedSliderBox.width * 0.4, pausedSliderBox.y + pausedSliderBox.height / 2);
    await page.locator('.scene-chip', { hasText: 'Storm cabin' }).click();
    await page.click('#studio-btn');
    await page.click('[data-mask="office"]');
    await page.click('[data-close-dialog="studio-dialog"]');
    await page.waitForTimeout(250);
    const tunedWhilePaused = await getLiveAudioState(page);
    assert.equal(await page.textContent('#status-tag'), 'Paused', 'Status must remain Paused when tuning while paused');
    assert.equal(tunedWhilePaused.dataRunning, 'false');
    assert.equal(tunedWhilePaused.dataPaused, 'true', 'Audio must stay paused when tuning while paused');
    assert.equal(tunedWhilePaused.state, 'suspended', 'AudioContext must stay suspended when tuning while paused');
    assert.equal(tunedWhilePaused.rms, 0, `Audio must stay silent while paused, got rms=${tunedWhilePaused.rms}`);
    assert.equal(await page.textContent('#active-badge'), '4', 'Storm cabin scene mix should update UI while paused');

    // Turn off office mask again while still paused so Audio Lab state stays clean
    await page.click('#studio-btn');
    await page.click('[data-mask="off"]');
    await page.click('[data-close-dialog="studio-dialog"]');

    // RESUME timer via Spacebar -> audio MUST resume with the newly tuned Storm cabin mix!
    await page.keyboard.press('Space');
    await page.waitForTimeout(350);
    const resumedAudio = await getLiveAudioState(page);
    assert.equal(resumedAudio.dataRunning, 'true');
    assert.equal(resumedAudio.dataPaused, 'false');
    assert.equal(resumedAudio.state, 'running');
    assert.ok(resumedAudio.rms > 0.002, `Audio should resume on Resume, got rms=${resumedAudio.rms}`);

    // RESET timer -> audio MUST stop!
    await page.click('#reset-btn');
    await page.waitForTimeout(450);
    const resetAudio = await getLiveAudioState(page);
    assert.equal(resetAudio.dataRunning, 'false');
    assert.equal(resetAudio.dataPaused, 'true');
    assert.equal(resetAudio.state, 'suspended', 'AudioContext should suspend after Reset fade-out');
    assert.equal(resetAudio.rms, 0, `Audio must be silent after Reset, got rms=${resetAudio.rms}`);
    assert.equal(await page.textContent('#active-badge'), '4', 'Channel mix levels must stay preserved on Reset');
    console.log('  ✓ Pause and Reset smoothly silence & suspend audio; Resume restores mix');

    // ------------------------------------------------------------------
    // 4. Space shortcut works right after dragging a slider!
    // ------------------------------------------------------------------
    const sliderBox = await sliders.nth(4).boundingBox(); // Brown slider
    await page.mouse.click(sliderBox.x + sliderBox.width * 0.5, sliderBox.y + sliderBox.height / 2);
    await page.waitForTimeout(200);
    // Adjusting slider > 0 while paused previews audio
    const previewAudio = await getLiveAudioState(page);
    assert.equal(previewAudio.dataPaused, 'false');
    assert.equal(previewAudio.state, 'running');
    // Press Space while slider has focus -> starts timer!
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-running')), 'true');
    // Press R while slider/page has focus -> resets timer and stops audio!
    await page.keyboard.press('r');
    await page.waitForTimeout(400);
    assert.equal((await getLiveAudioState(page)).rms, 0);
    console.log('  ✓ Keyboard shortcuts (Space, R) work cleanly after dragging sliders');

    // ------------------------------------------------------------------
    // 5. Type short timer (0:02) -> click Start directly (blur-commit) -> completes & stops ambient audio!
    // ------------------------------------------------------------------
    await page.click('#time-display');
    await page.fill('#time-input', '0:02');
    // Click Start directly WITHOUT pressing Enter first!
    await page.click('#toggle-btn');
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-running')), 'true');
    const shortRunning = await getLiveAudioState(page);
    assert.ok(shortRunning.rms > 0.002, 'Audio should play during typed 2s session');

    // Wait for completion (2.4s)
    await page.waitForTimeout(2400);
    assert.equal(await page.textContent('#status-tag'), 'Complete');
    assert.equal(await page.textContent('#time-display'), '00:00');
    assert.match(await page.textContent('#tally-label'), /^1 · 1m$/);
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-audio-paused')), 'true');
    console.log('  ✓ Blur-commit typed timer (0:02) runs to completion, logs session, and stops ambient audio');

    // ------------------------------------------------------------------
    // 6. Breathe mode Start/Pause stops audio too
    // ------------------------------------------------------------------
    await page.click('[data-preset="breathe"]');
    await page.click('#toggle-btn'); // Start breathe
    await page.waitForTimeout(300);
    assert.ok((await getLiveAudioState(page)).rms > 0.002);
    await page.click('#toggle-btn'); // Pause breathe
    await page.waitForTimeout(450);
    assert.equal((await getLiveAudioState(page)).rms, 0);
    await page.click('[data-preset="focus"]');
    console.log('  ✓ Breathe mode Pause stops audio cleanly');

    // ------------------------------------------------------------------
    // 7. Audio Lab + Clear Mix + Mute auto-unmute + Custom Scene naming + Share hash reload
    // ------------------------------------------------------------------
    // Turn on Noise Mask & Binaural, then Clear Mix -> must silence EVERYTHING!
    await page.click('#studio-btn');
    await page.click('[data-mask="office"]');
    await page.click('[data-binaural="alpha"]');
    await page.click('[data-close-dialog="studio-dialog"]');
    await page.waitForTimeout(250);
    await page.click('#clear-mix-btn');
    await page.waitForTimeout(450);
    const clearedAudio = await getLiveAudioState(page);
    assert.ok(clearedAudio.rms < 0.0005, `Clear mix must silence channels + Mask + Binaural, got rms=${clearedAudio.rms}`);

    // Mute -> toggle Rain ON -> auto-unmutes and plays!
    await page.click('#mute-btn');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-muted')), 'true');
    await toggles.nth(0).click();
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-muted')), 'false');
    assert.ok((await getLiveAudioState(page)).rms > 0.001);

    // Custom scene save -> delete Custom 1 -> save again -> must name "Custom 1", no duplicate "Custom 2"!
    await page.locator('.scene-chip-save').click(); // Custom 1
    await toggles.nth(2).click();
    await page.locator('.scene-chip-save').click(); // Custom 2
    await page.locator('.scene-chip-del').first().click(); // delete Custom 1
    await toggles.nth(3).click();
    await page.locator('.scene-chip-save').click(); // should reuse "Custom 1"!
    const chipTexts = await page.locator('.scene-chip').allTextContents();
    assert.equal(chipTexts.filter((t) => t.startsWith('Custom 2')).length, 1, `Unexpected duplicate Custom 2: ${chipTexts}`);
    assert.equal(chipTexts.filter((t) => t.startsWith('Custom 1')).length, 1, `Expected reused Custom 1: ${chipTexts}`);

    // Share mix link -> edit mix -> reload -> must preserve edited mix (no stale #mix= reset!)
    await page.click('#share-mix-btn');
    assert.match(page.url(), /#mix=/);
    await toggles.nth(5).click(); // add Hearth after sharing
    assert.equal(page.url().includes('#mix='), false, 'Stale #mix= hash should clear on user edit');
    const savedBeforeReload = await page.evaluate(() => JSON.parse(localStorage.getItem('still.mix')));
    await page.reload({ waitUntil: 'networkidle' });
    const savedAfterReload = await page.evaluate(() => JSON.parse(localStorage.getItem('still.mix')));
    assert.deepEqual(savedAfterReload, savedBeforeReload, 'Reload must not reset edited mix back to old shared hash');
    console.log('  ✓ Clear Mix, Mute auto-unmute, Custom scene naming, and Share-hash reload integrity');

    // ------------------------------------------------------------------
    // 8. Infant Sleep White Noise Studio (8 channels, PCM audit, timers, Dim, Touch Lock)
    // ------------------------------------------------------------------
    await page.click('#mode-sleep-btn');
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-app-mode')), 'sleep');
    assert.equal(await page.isVisible('#tally-btn'), false, 'Focus tally should hide in Sleep mode');
    assert.equal(await page.isVisible('#baby-safe-btn'), true, 'Baby-safe guard should be visible in Sleep mode');
    assert.equal(await page.getAttribute('#baby-safe-btn', 'aria-pressed'), 'true');
    assert.equal(await page.textContent('#time-display'), '∞', 'All night continuous mode should display ∞');

    // Verify all 8 infant sleep channels render cleanly
    const sleepLabels = await page.locator('#channels .channel-toggle').allTextContents();
    assert.deepEqual(sleepLabels, ['White', 'Pink', 'Womb', 'Heart', 'Shush', 'Fan', 'Car Ride', 'Lullaby']);

    // Click Womb & heart scene -> starts audible infant soundscape
    await page.locator('.scene-chip', { hasText: 'Womb & heart' }).click();
    await page.waitForTimeout(450);
    const sleepSceneAudio = await getLiveAudioState(page);
    assert.equal(sleepSceneAudio.state, 'running');
    assert.ok(sleepSceneAudio.rms > 0.001, `Expected audible Womb & heart RMS, got ${sleepSceneAudio.rms}`);

    // Offline PCM audit of all 8 infant sleep channels maxed (with Baby-Safe Guard ON)
    const sleepPcmAudit = await page.evaluate(async () => {
      const mod = await import('./src/audio.js');
      const origAC = window.AudioContext;
      const origWAC = window.webkitAudioContext;
      const sr = 48000;
      const offline = new OfflineAudioContext(2, sr * 6, sr);
      window.AudioContext = function () { return offline; };
      window.webkitAudioContext = window.AudioContext;

      const eng = new mod.SoundscapeEngine();
      eng.setBabySafeMode(true);
      for (const id of ['white', 'pink', 'womb', 'heartbeat', 'shush', 'fan', 'car', 'lullaby']) {
        eng.setLevel(id, 1.0);
      }
      eng.setMasterVolume(1.0);
      window.AudioContext = origAC;
      window.webkitAudioContext = origWAC;

      const rendered = await offline.startRendering();
      const L = rendered.getChannelData(0);
      const R = rendered.getChannelData(1);
      let peak = 0;
      let clips = 0;
      let nans = 0;
      for (let i = 0; i < L.length; i++) {
        if (Number.isNaN(L[i]) || Number.isNaN(R[i])) nans++;
        const aL = Math.abs(L[i]);
        const aR = Math.abs(R[i]);
        if (aL >= 0.99 || aR >= 0.99) clips++;
        if (aL > peak) peak = aL;
        if (aR > peak) peak = aR;
      }
      eng.dispose();
      return { peak: Number(peak.toFixed(4)), clips, nans };
    });
    assert.equal(sleepPcmAudit.nans, 0, 'Infant sleep audio must never produce NaNs');
    assert.equal(sleepPcmAudit.clips, 0, `Maxed infant sleep mix must not clip (peak=${sleepPcmAudit.peak})`);
    assert.ok(sleepPcmAudit.peak < 0.99 && sleepPcmAudit.peak > 0.05, `Expected healthy baby-safe peak, got ${sleepPcmAudit.peak}`);

    // Continuous All night playback counts elapsed time and pauses cleanly
    await page.click('#toggle-btn'); // Start continuous sleep
    await page.waitForTimeout(1250);
    assert.equal(await page.textContent('#status-tag'), 'All night · ∞');
    assert.notEqual(await page.textContent('#time-display'), '∞', 'Elapsed time should replace ∞ while playing');
    await page.click('#toggle-btn'); // Pause continuous sleep
    await page.waitForTimeout(600);
    assert.equal((await getLiveAudioState(page)).rms, 0, 'Pausing sleep must silence audio');

    // Tuning sleep channels or scenes while sleep is PAUSED must stay silent & keep Paused state synced!
    await page.locator('.scene-chip', { hasText: 'Shush & calm' }).click();
    await page.locator('#channels .channel-toggle').nth(0).click(); // White ON while paused
    await page.waitForTimeout(250);
    const sleepTunedPaused = await getLiveAudioState(page);
    assert.equal(await page.textContent('#status-tag'), 'Paused');
    assert.equal(sleepTunedPaused.dataPaused, 'true', 'Sleep audio must stay paused when tuning while paused');
    assert.equal(sleepTunedPaused.rms, 0, 'Sleep audio must stay silent while paused');
    // Resume sleep -> plays the tuned sleep mix cleanly
    await page.click('#toggle-btn'); // Resume
    await page.waitForTimeout(550);
    const sleepResumed = await getLiveAudioState(page);
    assert.equal(sleepResumed.dataPaused, 'false');
    assert.ok(sleepResumed.rms > 0.0005, `Expected resumed sleep audio RMS, got ${sleepResumed.rms}`);
    await page.click('#toggle-btn'); // Pause again before switching preset
    await page.waitForTimeout(450);

    // Timed Sleep (Nap) -> type 0:02 -> completes SILENTLY (no wake-up chime, no Focus tally increment!)
    await page.click('[data-sleep-preset="nap"]');
    assert.equal(await page.textContent('#time-display'), '45:00');
    await page.click('#time-display');
    await page.fill('#time-input', '0:02');
    await page.click('#toggle-btn'); // blur-commit & start
    await page.waitForTimeout(2600);
    assert.equal(await page.textContent('#status-tag'), 'Faded out');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-audio-paused')), 'true');
    await page.waitForTimeout(450);
    assert.equal((await getLiveAudioState(page)).rms, 0, 'Completed sleep timer must remain completely silent (zero chime)');

    // Nursery Night Dim & Touch Lock (short tap fails, 1s press-and-hold unlocks!)
    await page.click('#nursery-dim-btn');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-nursery-dim')), 'true');
    assert.equal(await page.getAttribute('#meta-theme-color', 'content'), '#070303');

    await page.click('#touch-lock-btn');
    assert.equal(await page.isVisible('#touch-lock-overlay'), true);
    // Short tap must NOT unlock
    await page.click('#unlock-hold-btn');
    await page.waitForTimeout(120);
    assert.equal(await page.isVisible('#touch-lock-overlay'), true, 'Short tap must not unlock touch lock');
    // Press-and-hold for 1.15s unlocks cleanly
    const unlockBox = await page.locator('#unlock-hold-btn').boundingBox();
    await page.mouse.move(unlockBox.x + unlockBox.width / 2, unlockBox.y + unlockBox.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1150);
    await page.mouse.up();
    assert.equal(await page.isVisible('#touch-lock-overlay'), false, 'Hold-to-unlock should dismiss touch lock');

    // Share #sleep= link & mobile viewport check in Sleep mode
    await page.click('#share-mix-btn');
    assert.match(page.url(), /#sleep=/);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(100);
    const sleepOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(sleepOverflow, false, 'Mobile Sleep layout must not overflow horizontally');

    // Switch back to Focus -> tally remained 1 (Sleep session did NOT pollute Focus history!)
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.click('#mode-focus-btn');
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-app-mode')), 'focus');
    assert.match(await page.textContent('#tally-label'), /^1 · 1m$/, 'Sleep timer must not log into Focus tally');
    console.log(`  ✓ Infant Sleep Studio (8 channels, PCM peak=${sleepPcmAudit.peak}, silent fade, Night Dim, Touch Lock)`);

    // ------------------------------------------------------------------
    // 9. Responsive mobile viewport check in Focus mode (no horizontal overflow)
    // ------------------------------------------------------------------
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(100);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, 'Mobile layout must not overflow horizontally');
    console.log('  ✓ Mobile viewport (390×844) clean with zero horizontal overflow');

    assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join('; ')}`);
    assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join('; ')}`);
    console.log(`✅ ${engineName}: ALL real-user E2E checks passed with 0 errors!`);
  } finally {
    await browser.close();
  }
}

const baseHandler = createRequestHandler(ROOT_DIR);
const server = http.createServer((req, res) => {
  if ((req.url || '').split('?')[0] === '/_vercel/insights/script.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end('');
    return;
  }
  return baseHandler(req, res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

try {
  await runSuite('chromium', chromium, baseUrl);
  await runSuite('webkit', webkit, baseUrl);
} finally {
  await new Promise((resolve) => server.close(resolve));
}
