(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isFile = window.location.protocol === 'file:';
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const rand = (min, max) => min + Math.random() * (max - min);
  const prefersReduced = () => reduceMotion.matches;

  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  window.scrollTo(0, 0);

  /* ------------------------------------------------------------------
     Tiny toast helper
  ------------------------------------------------------------------ */
  const toastEl = $('#toast');
  const toastText = $('#toastText');
  let toastTimer = 0;
  function toast(message, duration = 3200) {
    if (!toastEl || !toastText) return;
    window.clearTimeout(toastTimer);
    toastText.textContent = message;
    toastEl.classList.add('is-visible');
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, duration);
  }

  /* ------------------------------------------------------------------
     Soundscape — generated music box, no external audio files
  ------------------------------------------------------------------ */
  const Sound = (() => {
    let ctx = null;
    let master = null;
    let echo = null;
    let timer = 0;
    let step = 0;
    let started = false;
    let supported = true;

    const melody = [
      659.25, 783.99, 880.00, 1046.50,
      880.00, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99,
      880.00, 783.99, 659.25, 523.25
    ];

    function init() {
      if (ctx) return true;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
          supported = false;
          return false;
        }
        ctx = new AudioCtx();
        master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);

        echo = ctx.createDelay(1.2);
        echo.delayTime.value = 0.34;
        const feedback = ctx.createGain();
        feedback.gain.value = 0.24;
        const wet = ctx.createGain();
        wet.gain.value = 0.2;
        echo.connect(feedback);
        feedback.connect(echo);
        echo.connect(wet);
        wet.connect(master);
        return true;
      } catch (error) {
        supported = false;
        return false;
      }
    }

    function note(frequency, when, duration, volume = 0.12) {
      if (!ctx || !master) return;
      const t = when || ctx.currentTime;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      const harmonicGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, t);
      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(frequency * 2.005, t);
      harmonicGain.gain.setValueAtTime(0.035, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc.connect(gain);
      harmonic.connect(harmonicGain);
      harmonicGain.connect(gain);
      gain.connect(master);
      gain.connect(echo);

      osc.start(t);
      harmonic.start(t);
      osc.stop(t + duration + 0.1);
      harmonic.stop(t + duration + 0.1);
    }

    function scheduleNext(delay) {
      if (!started) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!started || !ctx) return;
        const frequency = melody[step % melody.length];
        note(frequency, ctx.currentTime + 0.02, 2.15, 0.115);
        if (step % 8 === 3) {
          note(frequency * 2, ctx.currentTime + 0.28, 1.7, 0.035);
        }
        if (step % 8 === 0) {
          note(261.63, ctx.currentTime + 0.05, 3.3, 0.032);
        }
        step += 1;
        scheduleNext();
      }, delay || 1260);
    }

    function start() {
      if (!init()) {
        supported = false;
        return false;
      }
      if (!ctx) return false;
      started = true;
      ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
      master.gain.exponentialRampToValueAtTime(0.095, now + 1.8);
      scheduleNext(450);
      return true;
    }

    function stop() {
      started = false;
      window.clearTimeout(timer);
      if (!ctx || !master) return;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    }

    function chime(frequency = 880, volume = 0.075, duration = 1.15) {
      if (!started || !ctx || !master) return;
      note(frequency, ctx.currentTime + 0.01, duration, volume);
    }

    function sparkle() {
      if (!started || !ctx) return;
      const notes = [659.25, 783.99, 1046.50, 1318.51];
      notes.forEach((freq, index) => {
        window.setTimeout(() => chime(freq, 0.06, 1.4), index * 140);
      });
    }

    function whoosh() {
      if (!started || !ctx || !master) return;
      try {
        const duration = 0.55;
        const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        }
        const source = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        source.buffer = buffer;
        filter.type = 'bandpass';
        filter.frequency.value = 850;
        filter.Q.value = 0.7;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        source.start();
      } catch (error) {
        /* silent fallback */
      }
    }

    function isOn() {
      return started;
    }

    function canPlay() {
      return supported;
    }

    function pauseForVisibility() {
      if (!ctx) return;
      window.clearTimeout(timer);
      if (ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    }

    function resumeFromVisibility() {
      if (!ctx || !started) return;
      ctx.resume().then(() => {
        scheduleNext(700);
      }).catch(() => {});
    }

    return { start, stop, chime, sparkle, whoosh, isOn, canPlay, pauseForVisibility, resumeFromVisibility };
  })();

  /* ------------------------------------------------------------------
     Starfield
  ------------------------------------------------------------------ */
  const starCanvas = $('#starfield');
  const starCtx = starCanvas ? starCanvas.getContext('2d') : null;
  let starW = 0;
  let starH = 0;
  let starDPR = 1;
  let stars = [];
  let starRaf = 0;
  let nextShootingStar = 0;
  let shootingStar = null;

  function makeStars() {
    const count = reduceMotion.matches ? 38 : (starW < 620 ? 58 : 110);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * starW,
      y: Math.random() * starH,
      r: rand(0.45, 1.45),
      alpha: rand(0.25, 0.9),
      phase: Math.random() * Math.PI * 2,
      speed: rand(0.0005, 0.0018),
      tint: Math.random() > 0.82 ? 'rose' : (Math.random() > 0.65 ? 'gold' : 'white'),
      cross: Math.random() > 0.92
    }));
    nextShootingStar = performance.now() + rand(7000, 14000);
  }

  function resizeStars() {
    if (!starCanvas || !starCtx) return;
    starW = window.innerWidth;
    starH = window.innerHeight;
    starDPR = Math.min(window.devicePixelRatio || 1, 2);
    starCanvas.width = Math.floor(starW * starDPR);
    starCanvas.height = Math.floor(starH * starDPR);
    starCtx.setTransform(starDPR, 0, 0, starDPR, 0, 0);
    makeStars();
    drawStars(performance.now(), true);
  }

  function starColor(tint, alpha) {
    if (tint === 'gold') return `rgba(245, 209, 139, ${alpha})`;
    if (tint === 'rose') return `rgba(242, 168, 187, ${alpha})`;
    return `rgba(255, 246, 232, ${alpha})`;
  }

  function drawStars(time, staticFrame = false) {
    if (!starCtx) return;
    starCtx.clearRect(0, 0, starW, starH);
    const reduced = prefersReduced();

    stars.forEach((star) => {
      const twinkle = reduced ? 1 : (0.65 + Math.sin(time * star.speed + star.phase) * 0.35);
      const alpha = clamp(star.alpha * twinkle, 0.05, 1);
      starCtx.beginPath();
      starCtx.fillStyle = starColor(star.tint, alpha);
      starCtx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      starCtx.fill();

      if (star.cross) {
        const glow = star.r * 4;
        starCtx.save();
        starCtx.globalAlpha = alpha * 0.35;
        starCtx.strokeStyle = starColor(star.tint, 1);
        starCtx.lineWidth = 0.5;
        starCtx.beginPath();
        starCtx.moveTo(star.x - glow, star.y);
        starCtx.lineTo(star.x + glow, star.y);
        starCtx.moveTo(star.x, star.y - glow);
        starCtx.lineTo(star.x, star.y + glow);
        starCtx.stroke();
        starCtx.restore();
      }
    });

    if (reduced) {
      starCtx.globalAlpha = 1;
      return;
    }

    if (!shootingStar && time > nextShootingStar && !staticFrame) {
      shootingStar = {
        x: rand(starW * 0.08, starW * 0.82),
        y: rand(starH * 0.08, starH * 0.42),
        vx: rand(2.4, 4.2),
        vy: rand(0.8, 1.6),
        life: 1,
        length: rand(60, 120)
      };
    }

    if (shootingStar) {
      const s = shootingStar;
      const gradient = starCtx.createLinearGradient(
        s.x, s.y,
        s.x - s.length, s.y - s.length * (s.vy / s.vx)
      );
      gradient.addColorStop(0, `rgba(255, 246, 232, ${0.85 * s.life})`);
      gradient.addColorStop(0.18, `rgba(245, 209, 139, ${0.45 * s.life})`);
      gradient.addColorStop(1, 'rgba(245, 209, 139, 0)');
      starCtx.save();
      starCtx.strokeStyle = gradient;
      starCtx.lineWidth = 1.1;
      starCtx.beginPath();
      starCtx.moveTo(s.x, s.y);
      starCtx.lineTo(s.x - s.length, s.y - s.length * (s.vy / s.vx));
      starCtx.stroke();
      starCtx.restore();
      s.x += s.vx * 2.2;
      s.y += s.vy * 2.2;
      s.life -= 0.012;
      if (s.life <= 0 || s.x > starW + 150 || s.y > starH + 150) {
        shootingStar = null;
        nextShootingStar = time + rand(9000, 19000);
      }
    }
  }

  function starLoop(time) {
    drawStars(time);
    starRaf = window.requestAnimationFrame(starLoop);
  }

  if (starCanvas && starCtx) {
    resizeStars();
    if (!prefersReduced()) {
      starRaf = window.requestAnimationFrame(starLoop);
    }
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resizeStars, 120);
    }, { passive: true });
    const onMotionPreferenceChange = () => {
      window.cancelAnimationFrame(starRaf);
      resizeStars();
      if (!prefersReduced()) {
        starRaf = window.requestAnimationFrame(starLoop);
      }
    };
    if (typeof reduceMotion.addEventListener === 'function') {
      reduceMotion.addEventListener('change', onMotionPreferenceChange);
    } else if (typeof reduceMotion.addListener === 'function') {
      reduceMotion.addListener(onMotionPreferenceChange);
    }
  }

  /* ------------------------------------------------------------------
     Confetti & fireworks canvas
  ------------------------------------------------------------------ */
  const fxCanvas = $('#fx');
  const fxCtx = fxCanvas ? fxCanvas.getContext('2d') : null;
  let fxW = 0;
  let fxH = 0;
  let fxDPR = 1;
  let particles = [];
  let fxRaf = 0;
  let lastFxTime = 0;
  const palette = ['#f2a8bb', '#e87995', '#f5d18b', '#fff6e8', '#bca7ef', '#ffd6df', '#ecc47d'];

  function resizeFx() {
    if (!fxCanvas || !fxCtx) return;
    fxW = window.innerWidth;
    fxH = window.innerHeight;
    fxDPR = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.floor(fxW * fxDPR);
    fxCanvas.height = Math.floor(fxH * fxDPR);
    fxCtx.setTransform(fxDPR, 0, 0, fxDPR, 0, 0);
  }

  function addBurst(x, y, count = 70, options = {}) {
    if (!fxCtx) return;
    const room = 850 - particles.length;
    if (room <= 0) return;
    const limitedCount = Math.min(count, room);
    const firework = options.firework === true;
    const actualCount = prefersReduced() ? Math.min(limitedCount, 18) : limitedCount;
    for (let i = 0; i < actualCount; i += 1) {
      const angle = options.angle !== undefined
        ? options.angle + rand(-0.9, 0.9)
        : rand(0, Math.PI * 2);
      const speed = options.speed !== undefined
        ? rand(options.speed * 0.35, options.speed)
        : rand(firework ? 1.8 : 2.1, firework ? 7.2 : 9.2);
      const shapeRoll = Math.random();
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed * (firework ? 1 : rand(0.65, 1.15)),
        vy: Math.sin(angle) * speed * (firework ? 1 : rand(0.65, 1.15)) - (firework ? 0.4 : rand(1.2, 3.8)),
        gravity: firework ? rand(0.035, 0.065) : rand(0.11, 0.18),
        drag: firework ? 0.983 : 0.991,
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.18, 0.18),
        width: firework ? rand(1.2, 2.8) : rand(3, 7),
        height: firework ? rand(1.2, 2.8) : rand(5, 11),
        color: options.colors ? options.colors[Math.floor(Math.random() * options.colors.length)] : palette[Math.floor(Math.random() * palette.length)],
        shape: firework ? (shapeRoll > 0.65 ? 'dot' : 'spark') : (shapeRoll > 0.82 ? 'circle' : (shapeRoll > 0.62 ? 'ribbon' : 'rect')),
        life: firework ? rand(58, 100) : rand(80, 140),
        maxLife: firework ? 100 : 140,
        alpha: firework ? 1 : 0.95
      });
    }
    if (!fxRaf) {
      lastFxTime = performance.now();
      fxRaf = window.requestAnimationFrame(fxLoop);
    }
  }

  function drawParticle(p) {
    fxCtx.save();
    fxCtx.globalAlpha = clamp(p.life / 32, 0, 1) * p.alpha;
    fxCtx.translate(p.x, p.y);
    fxCtx.rotate(p.rot);
    fxCtx.fillStyle = p.color;
    if (p.shape === 'rect') {
      fxCtx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
    } else if (p.shape === 'ribbon') {
      fxCtx.strokeStyle = p.color;
      fxCtx.lineWidth = 1.6;
      fxCtx.beginPath();
      fxCtx.moveTo(-p.width / 2, 0);
      fxCtx.quadraticCurveTo(0, p.height / 2, p.width, 0);
      fxCtx.stroke();
    } else if (p.shape === 'dot' || p.shape === 'spark') {
      fxCtx.beginPath();
      fxCtx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
      fxCtx.fill();
      if (p.shape === 'spark' && p.life > 35) {
        fxCtx.globalAlpha *= 0.3;
        fxCtx.strokeStyle = p.color;
        fxCtx.lineWidth = 0.7;
        fxCtx.beginPath();
        fxCtx.moveTo(-p.width * 2, 0);
        fxCtx.lineTo(p.width * 2, 0);
        fxCtx.moveTo(0, -p.width * 2);
        fxCtx.lineTo(0, p.width * 2);
        fxCtx.stroke();
      }
    } else {
      fxCtx.beginPath();
      fxCtx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
      fxCtx.fill();
    }
    fxCtx.restore();
  }

  function fxLoop(time) {
    if (!fxCtx) return;
    const delta = Math.min(2.5, Math.max(0.4, (time - lastFxTime) / 16.67));
    lastFxTime = time;
    fxCtx.clearRect(0, 0, fxW, fxH);

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.vx *= Math.pow(p.drag, delta);
      p.vy = p.vy * Math.pow(p.drag, delta) + p.gravity * delta;
      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.rot += p.vr * delta;
      p.life -= delta;
      if (p.life <= 0 || p.y > fxH + 80 || p.x < -120 || p.x > fxW + 120) {
        particles.splice(i, 1);
        continue;
      }
      drawParticle(p);
    }

    if (particles.length) {
      fxRaf = window.requestAnimationFrame(fxLoop);
    } else {
      window.cancelAnimationFrame(fxRaf);
      fxRaf = 0;
      fxCtx.clearRect(0, 0, fxW, fxH);
    }
  }

  if (fxCanvas && fxCtx) {
    resizeFx();
    let fxResizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(fxResizeTimer);
      fxResizeTimer = window.setTimeout(resizeFx, 120);
    }, { passive: true });
  }

  function centerOf(element) {
    if (!element) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function celebrateEntry() {
    const x = window.innerWidth / 2;
    const y = window.innerHeight * 0.56;
    addBurst(x, y, 96, { speed: 11 });
    window.setTimeout(() => {
      addBurst(window.innerWidth * 0.18, window.innerHeight * 0.38, 40, { speed: 8 });
      addBurst(window.innerWidth * 0.82, window.innerHeight * 0.32, 40, { speed: 8 });
    }, 240);
  }

  function launchFireworks() {
    if (prefersReduced()) {
      addBurst(window.innerWidth / 2, window.innerHeight * 0.34, 16, { speed: 3.5 });
      return;
    }
    const spots = [
      [0.22, 0.36], [0.49, 0.22], [0.74, 0.34],
      [0.35, 0.48], [0.63, 0.5], [0.84, 0.25]
    ];
    const colors = [
      ['#f8e4bb', '#f5d18b', '#fff6e8'],
      ['#f2a8bb', '#e87995', '#ffd8dc'],
      ['#bca7ef', '#f5d18b', '#fff6e8']
    ];
    spots.forEach(([x, y], index) => {
      window.setTimeout(() => {
        addBurst(window.innerWidth * x, window.innerHeight * y, 72, {
          firework: true,
          speed: 7.4,
          colors: colors[index % colors.length]
        });
        if (index % 2 === 0) Sound.chime([659.25, 783.99, 1046.5][index % 3], 0.05, 1.3);
      }, index * 280);
    });
    window.setTimeout(() => {
      addBurst(window.innerWidth / 2, window.innerHeight * 0.34, 110, {
        firework: true,
        speed: 9.5,
        colors: ['#f5d18b', '#f2a8bb', '#bca7ef', '#fff6e8']
      });
    }, 1720);
  }

  /* ------------------------------------------------------------------
     Sound toggle
  ------------------------------------------------------------------ */
  const soundToggle = $('#soundToggle');
  const soundLabel = $('.sound-label', soundToggle || document);
  function updateSoundUI(on) {
    if (!soundToggle) return;
    soundToggle.setAttribute('aria-pressed', String(on));
    soundToggle.setAttribute('aria-label', on ? '关闭背景音乐' : '开启背景音乐');
    if (soundLabel) soundLabel.textContent = on ? '音乐' : '静音';
  }

  if (soundToggle) {
    soundToggle.addEventListener('click', () => {
      if (!Sound.canPlay()) {
        toast('当前浏览器不支持背景音乐，但祝福已经送达 ✦');
        return;
      }
      if (Sound.isOn()) {
        Sound.stop();
        updateSoundUI(false);
        toast('已静音。祝福还在继续 ✦');
      } else {
        const started = Sound.start();
        updateSoundUI(started);
        if (started) {
          Sound.chime(880, 0.05, 1.3);
          toast('音乐已开启，慢慢听 ✦');
        }
      }
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      Sound.pauseForVisibility();
    } else {
      Sound.resumeFromVisibility();
    }
  });

  /* ------------------------------------------------------------------
     Intro / envelope
  ------------------------------------------------------------------ */
  const intro = $('#intro');
  const enterBtn = $('#enterBtn');
  const pageBehindIntro = [$('#siteHead'), $('#main'), $('.site-footer')].filter(Boolean);
  let entered = false;

  pageBehindIntro.forEach((element) => {
    try { element.inert = true; } catch (error) { /* older browsers */ }
  });

  function enterSite() {
    if (entered) return;
    entered = true;
    window.__birthdayReady = true;

    if (enterBtn) {
      enterBtn.disabled = true;
      if (enterBtn.querySelector('span')) {
        enterBtn.querySelector('span').textContent = '正在为你点亮星星…';
      }
    }

    if (Sound.canPlay()) {
      const started = Sound.start();
      updateSoundUI(started);
    } else if (soundToggle) {
      soundToggle.hidden = true;
    }

    if (intro) intro.classList.add('is-opening');
    celebrateEntry();

    window.setTimeout(() => {
      document.body.classList.remove('is-locked');
      document.body.classList.add('is-entered');
      pageBehindIntro.forEach((element) => {
        try { element.inert = false; } catch (error) { /* older browsers */ }
      });
      if (intro) {
        intro.classList.add('is-done');
        intro.setAttribute('aria-hidden', 'true');
      }
      const main = $('#main');
      if (main) {
        main.setAttribute('tabindex', '-1');
        main.focus({ preventScroll: true });
      }
    }, 980);

    window.setTimeout(() => {
      if (intro && intro.parentNode) {
        intro.parentNode.removeChild(intro);
      }
    }, 2200);
  }

  if (enterBtn) {
    enterBtn.addEventListener('click', enterSite);
  }

  /* ------------------------------------------------------------------
     Long press to blow out the candles
  ------------------------------------------------------------------ */
  const wishBtn = $('#wishBtn');
  const wishLabel = $('#wishLabel');
  const wishStatus = $('#wishStatus');
  const cake = $('#cake');
  let charging = false;
  let wished = false;
  let chargeFrame = 0;
  let chargeStart = 0;
  let progress = 0;
  const HOLD_DURATION = 1800;

  function setCharge(value) {
    progress = clamp(value, 0, 1);
    if (wishBtn) wishBtn.style.setProperty('--charge', progress.toFixed(3));
  }

  function resetWishButton() {
    if (!wishBtn || wished) return;
    wishBtn.classList.remove('is-charging');
    if (wishLabel) wishLabel.textContent = '按住 2 秒 · 许个愿';
    if (wishStatus) wishStatus.textContent = '烛光里，藏着一句没说出口的祝福';
  }

  function stopCharge(cancelled = true) {
    if (!charging) return;
    charging = false;
    window.cancelAnimationFrame(chargeFrame);
    if (wishBtn) wishBtn.classList.remove('is-charging');
    if (!wished) {
      setCharge(0);
      if (cancelled) resetWishButton();
    }
  }

  function startCharge() {
    if (wished || charging || !wishBtn) return;
    charging = true;
    chargeStart = performance.now();
    setCharge(0);
    wishBtn.classList.add('is-charging');
    if (wishStatus) wishStatus.textContent = '把愿望想好，别急着松手…';
    if (wishLabel) wishLabel.textContent = '正在许愿…';

    const tick = (now) => {
      if (!charging) return;
      const ratio = clamp((now - chargeStart) / HOLD_DURATION, 0, 1);
      setCharge(ratio);
      if (ratio > 0.42 && ratio < 0.8 && wishLabel) {
        wishLabel.textContent = '愿望正在升空…';
      } else if (ratio >= 0.8 && wishLabel) {
        wishLabel.textContent = '再坚持一点点…';
      }
      if (ratio >= 1) {
        blowCandles();
        return;
      }
      chargeFrame = window.requestAnimationFrame(tick);
    };
    chargeFrame = window.requestAnimationFrame(tick);
  }

  function blowCandles() {
    if (wished) return;
    wished = true;
    charging = false;
    window.cancelAnimationFrame(chargeFrame);
    setCharge(1);
    if (wishBtn) {
      wishBtn.classList.remove('is-charging');
      wishBtn.classList.add('is-wished');
      wishBtn.disabled = true;
      wishBtn.setAttribute('aria-disabled', 'true');
      wishBtn.setAttribute('aria-label', '愿望已经寄出');
    }
    if (wishLabel) wishLabel.textContent = '愿望已寄出';
    if (wishStatus) wishStatus.textContent = '烛光收到啦 · 宇宙正在为你签收';
    if (cake) cake.classList.add('is-blown');
    document.body.classList.add('wish-made');

    Sound.whoosh();
    window.setTimeout(() => Sound.sparkle(), 320);

    const point = centerOf(cake);
    addBurst(point.x, point.y - 30, 76, { speed: 9 });
    window.setTimeout(() => {
      addBurst(point.x - 90, point.y - 110, 32, { speed: 7 });
      addBurst(point.x + 90, point.y - 90, 32, { speed: 7 });
    }, 220);

    window.setTimeout(() => {
      toast('愿望已寄出。愿它绕过所有弯路，刚好落在你身上。', 4200);
    }, 520);
  }

  if (wishBtn) {
    wishBtn.addEventListener('pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      try { wishBtn.setPointerCapture(event.pointerId); } catch (error) { /* noop */ }
      startCharge();
    });

    ['pointerup', 'pointercancel'].forEach((eventName) => {
      wishBtn.addEventListener(eventName, () => {
        if (charging) stopCharge(true);
      });
    });

    wishBtn.addEventListener('pointerleave', () => {
      if (charging) stopCharge(true);
    });

    wishBtn.addEventListener('click', (event) => {
      if (event.detail === 0 && !wished) {
        blowCandles();
      }
    });

    // Older QQ / Android WebViews may not implement Pointer Events.
    if (!('PointerEvent' in window)) {
      wishBtn.addEventListener('touchstart', (event) => {
        if (event.touches && event.touches.length === 1) {
          event.preventDefault();
          startCharge();
        }
      }, { passive: false });

      ['touchend', 'touchcancel'].forEach((eventName) => {
        wishBtn.addEventListener(eventName, () => {
          if (charging) stopCharge(true);
        });
      });
    }
  }

  /* ------------------------------------------------------------------
     Scroll reveal & nav
  ------------------------------------------------------------------ */
  const revealEls = $$('.reveal');
  if (prefersReduced() || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  } else {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  const siteHead = $('#siteHead');
  let scrollTicking = false;

  function updateScrollUI() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    if (siteHead) siteHead.classList.toggle('is-scrolled', scrollTop > 24);
    scrollTicking = false;
  }

  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateScrollUI);
    }
  }, { passive: true });
  updateScrollUI();

  const scrollCue = $('#scrollCue');
  if (scrollCue) {
    scrollCue.addEventListener('click', () => {
      const letterSection = $('#letter');
      if (letterSection) {
        letterSection.scrollIntoView({
          behavior: prefersReduced() ? 'auto' : 'smooth',
          block: 'start'
        });
      }
    });
  }

  /* ------------------------------------------------------------------
     Ticket flip
  ------------------------------------------------------------------ */
  $$('.ticket').forEach((ticket) => {
    let downX = 0;
    let downY = 0;
    let downTime = 0;

    ticket.addEventListener('pointerdown', (event) => {
      downX = event.clientX;
      downY = event.clientY;
      downTime = performance.now();
    });

    ticket.addEventListener('click', (event) => {
      const moved = Math.hypot((event.clientX || downX) - downX, (event.clientY || downY) - downY);
      const held = performance.now() - downTime;
      if (event.detail !== 0 && (moved > 12 || held > 1100)) return;
      const flipped = ticket.classList.toggle('is-flipped');
      ticket.setAttribute('aria-pressed', String(flipped));
      Sound.chime(flipped ? 783.99 : 659.25, 0.045, 0.9);
    });
  });

  /* ------------------------------------------------------------------
     Wax seal secret
  ------------------------------------------------------------------ */
  const seal = $('#seal');
  const letter = $('.letter');
  const sealSecret = $('#sealSecret');
  if (seal && letter && sealSecret) {
    seal.addEventListener('click', () => {
      const open = !letter.classList.contains('is-secret-open');
      letter.classList.toggle('is-secret-open', open);
      seal.setAttribute('aria-expanded', String(open));
      seal.setAttribute('aria-label', open ? '收起火漆印里的小秘密' : '打开火漆印里的小秘密');
      sealSecret.setAttribute('aria-hidden', String(!open));
      Sound.chime(open ? 880 : 659.25, 0.05, 1.1);
      if (open) {
        toast('嘘，这是只给佳蔚看的小秘密 ✦', 3000);
      }
    });
  }

  /* ------------------------------------------------------------------
     Moon easter egg
  ------------------------------------------------------------------ */
  const moon = $('#moon');
  let moonClicks = 0;
  let moonTimer = 0;
  if (moon) {
    moon.addEventListener('click', () => {
      moon.classList.remove('is-wiggling');
      void moon.offsetWidth;
      moon.classList.add('is-wiggling');
      Sound.chime(1046.5, 0.035, 0.9);
      moonClicks += 1;
      window.clearTimeout(moonTimer);
      moonTimer = window.setTimeout(() => { moonClicks = 0; }, 8000);

      if (moonClicks === 1) {
        toast('月亮好像有话想说，再轻轻点两下。', 2600);
      } else if (moonClicks === 2) {
        toast('还差最后一下。', 2200);
      } else if (moonClicks >= 3) {
        moonClicks = 0;
        const point = centerOf(moon);
        addBurst(point.x, point.y, 50, {
          speed: 6,
          colors: ['#f5d18b', '#fff6e8', '#f2a8bb']
        });
        Sound.sparkle();
        toast('月亮说：今年的吕佳蔚，会被很多很多爱包围。', 5200);
      }
    });
  }

  /* ------------------------------------------------------------------
     Interactive constellation
  ------------------------------------------------------------------ */
  const skyPanel = $('#skyPanel');
  const skyWish = $('#skyWish');
  const skyHint = $('#skyHint');
  const starCount = $('#starCount');
  const skyComplete = $('#skyComplete');
  const wishStars = $$('.wish-star');
  const scoreLines = $$('.sky-lines line');
  const litStars = new Set();
  const starWishes = [
    '愿你拥有很多很多钱，也拥有很多很多爱。',
    '愿你想去的地方，都有人陪你一起出发。',
    '愿你被世界温柔以待，也永远有底气做自己。',
    '愿你熬过的夜，都换来闪闪发光的清晨。',
    '愿你想念的人，刚好也在想念你。',
    '愿你永远有热爱，永远热泪盈眶。',
    '愿所有小确幸，都排队来敲你的门。',
    '愿新的一岁，快乐不止生日这一天。'
  ];
  let wishSwitchTimer = 0;

  function setSkyWish(text, hint) {
    if (!skyWish) return;
    window.clearTimeout(wishSwitchTimer);
    skyWish.classList.add('is-switching');
    wishSwitchTimer = window.setTimeout(() => {
      skyWish.textContent = text;
      skyWish.classList.remove('is-switching');
      if (skyHint && hint) skyHint.textContent = hint;
    }, 180);
  }

  function updateSkyLines() {
    scoreLines.forEach((line) => {
      const a = Number(line.dataset.a);
      const b = Number(line.dataset.b);
      line.classList.toggle('is-lit', litStars.has(a) && litStars.has(b));
    });
  }

  function completeConstellation() {
    if (!skyPanel) return;
    skyPanel.classList.add('is-complete');
    if (skyComplete) skyComplete.setAttribute('aria-hidden', 'false');
    if (starCount) starCount.textContent = '8 / 8';
    setSkyWish(
      '最后一颗星也亮了。原来所有的祝福，最后都指向同一句话：吕佳蔚，生日快乐。',
      '整片星空，都祝你快乐。'
    );
    Sound.sparkle();
    const point = centerOf(skyPanel);
    window.setTimeout(() => {
      addBurst(point.x, point.y + 30, 70, { speed: 8 });
    }, 500);
    window.setTimeout(() => {
      toast('八颗星，八份祝福，全部送达 ✦', 4400);
    }, 800);
  }

  wishStars.forEach((star) => {
    star.addEventListener('click', () => {
      const index = Number(star.dataset.star);
      if (!Number.isFinite(index)) return;
      const wasLit = litStars.has(index);

      if (!wasLit) {
        litStars.add(index);
        star.classList.add('is-lit');
        star.setAttribute('aria-pressed', 'true');
        star.setAttribute('aria-label', `第 ${index + 1} 颗星已点亮`);
        Sound.chime([659.25, 783.99, 880, 1046.5][index % 4], 0.055, 1.3);
        const point = centerOf(star);
        addBurst(point.x, point.y, 15, {
          speed: 3.8,
          colors: ['#f5d18b', '#fff6e8', '#f2a8bb']
        });
      } else {
        Sound.chime(880, 0.035, 0.8);
      }

      if (starCount) starCount.textContent = `${litStars.size} / 8`;
      setSkyWish(
        starWishes[index],
        wasLit ? '这颗星已经被你收好啦。' : `第 ${litStars.size} 份祝福，已被你收进口袋。`
      );
      updateSkyLines();

      if (litStars.size === 8) {
        window.setTimeout(completeConstellation, 420);
      }
    });
  });

  /* ------------------------------------------------------------------
     Fireworks & sharing
  ------------------------------------------------------------------ */
  const fireworksBtn = $('#fireworksBtn');
  if (fireworksBtn) {
    fireworksBtn.addEventListener('click', () => {
      launchFireworks();
      Sound.sparkle();
      toast('这一场烟花，只为吕佳蔚而放。', 4200);
    });
  }

  const shareBtn = $('#shareBtn');
  if (shareBtn) {
    shareBtn.addEventListener('click', async () => {
      const data = {
        title: '吕佳蔚，生日快乐 ✦',
        text: '有一份来自星星的生日惊喜，等你拆开。',
        url: window.location.href
      };
      try {
        if (navigator.share) {
          await navigator.share(data);
        } else if (navigator.clipboard && !isFile) {
          await navigator.clipboard.writeText(window.location.href);
          toast('链接已复制，去分享给佳蔚吧 ✦', 3400);
        } else {
          toast('截图保存这一页，也是很好的纪念 ✦', 4000);
        }
      } catch (error) {
        if (error && error.name !== 'AbortError') {
          toast('分享没有成功，试试截图或复制浏览器地址。', 3800);
        }
      }
    });
  }

  /* ------------------------------------------------------------------
     Keyboard niceties
  ------------------------------------------------------------------ */
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('is-locked')) {
      enterSite();
    }
  });

  // Re-sync progress after fonts/layout settle.
  window.addEventListener('load', () => {
    window.setTimeout(updateScrollUI, 120);
  });
})();
