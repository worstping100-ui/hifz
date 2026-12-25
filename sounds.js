/* Hifz interactive feedback — calm synthetic sound manager.
 *
 * One AudioContext, short warm envelopes, no audio files and no high click.
 * Load before feedback.js. The first gesture unlocks audio for iOS Safari and
 * home-screen launches.
 */
(function () {
  'use strict';

  const cfg = Object.assign({
    volume: 0.32,
    clickPitchJitter: 0.03,
    debug: true
  }, window.FEEDBACK_CONFIG || {});

  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let master = null;
  let compressor = null;
  let muted = false;
  let unlockListenersOn = false;

  function log() {
    if (!cfg.debug) return;
    const args = Array.prototype.slice.call(arguments);
    args.unshift('[feedback:sound]');
    console.log.apply(console, args);
  }

  function ensureContext() {
    if (ctx) return ctx;
    if (!AudioCtor) {
      log('AudioContext unsupported');
      return null;
    }
    try {
      ctx = new AudioCtor({ latencyHint: 'interactive' });
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -22;
      compressor.knee.value = 12;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = cfg.volume;
      master.connect(compressor);
      compressor.connect(ctx.destination);
    } catch (e) {
      log('AudioContext init failed', e && e.message);
      ctx = null;
      master = null;
      return null;
    }
    log('AudioContext created', { state: ctx.state, volume: cfg.volume });
    return ctx;
  }

  function removeUnlockListeners() {
    if (!unlockListenersOn) return;
    unlockListenersOn = false;
    document.removeEventListener('pointerdown', onFirstGesture, true);
    document.removeEventListener('touchstart', onFirstGesture, true);
    document.removeEventListener('keydown', onFirstGesture, true);
  }

  function onFirstGesture() {
    if (muted) return;
    unlock().then(function (ok) {
      if (ok) removeUnlockListeners();
    });
  }

  function listenForUnlock() {
    if (unlockListenersOn || !AudioCtor) return;
    unlockListenersOn = true;
    document.addEventListener('pointerdown', onFirstGesture, true);
    document.addEventListener('touchstart', onFirstGesture, true);
    document.addEventListener('keydown', onFirstGesture, true);
  }

  async function unlock() {
    const c = ensureContext();
    if (!c) return false;
    if (c.state === 'suspended' || c.state === 'interrupted') {
      try {
        await c.resume();
        log('AudioContext resumed', c.state);
      } catch (e) {
        log('AudioContext resume failed', e && e.message);
        return false;
      }
    }
    return c.state === 'running';
  }

  function now() {
    return ctx ? ctx.currentTime + 0.005 : 0;
  }

  function tone(opts) {
    if (!ctx) return;
    const type = opts.type || 'sine';
    const start = now() + (opts.delay || 0);
    const dur = Math.max(0.01, opts.dur || 0.1);
    const peak = opts.peak == null ? 0.1 : opts.peak;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), start);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), start + dur);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.014, dur / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function jitter(freq) {
    const amount = cfg.clickPitchJitter == null ? 0.03 : cfg.clickPitchJitter;
    return freq * (1 + (Math.random() * 2 - 1) * amount);
  }

  function chord(notes) {
    notes.forEach(function (n) {
      tone({ type: 'sine', freq: n[0], delay: n[1] || 0, dur: n[2] || 0.18, peak: n[3] == null ? 0.15 : n[3] });
    });
  }

  function schedule(name) {
    if (!ctx) return;
    switch (name) {
      case 'reveal':
        chord([[392, 0, 0.14, 0.13]]);
        break;
      case 'rateAgain':
        chord([[330, 0, 0.22, 0.15]]);
        break;
      case 'rateHard':
        chord([[440, 0, 0.18, 0.14]]);
        break;
      case 'rateGood':
        chord([[523.25, 0, 0.18, 0.15], [783.99, 0.07, 0.26, 0.13]]);
        break;
      case 'rateEasy':
        chord([[523.25, 0, 0.15, 0.15], [659.25, 0.07, 0.15, 0.13], [987.77, 0.14, 0.32, 0.12]]);
        break;
      case 'combo':
        chord([[987.77, 0, 0.12, 0.09], [1318.51, 0.08, 0.16, 0.08]]);
        break;
      case 'complete':
        chord([[523.25, 0, 0.2, 0.14], [659.25, 0.12, 0.2, 0.13], [783.99, 0.22, 0.22, 0.12], [1046.5, 0.34, 0.5, 0.11]]);
        break;
      case 'tick':
      case 'click':
        // A soft wooden tick: warm body, no high crack.
        tone({ type: 'sine', freq: jitter(440), endFreq: 330, dur: 0.055, peak: 0.14 });
        tone({ type: 'triangle', freq: jitter(220), dur: 0.035, peak: 0.035 });
        break;
      case 'success':
        // C5 to G5, felt-mallet softness rather than a game chime.
        tone({ type: 'sine', freq: 523.25, dur: 0.18, peak: 0.15 });
        tone({ type: 'triangle', freq: 523.25, dur: 0.14, peak: 0.035 });
        tone({ type: 'sine', freq: 783.99, dur: 0.2, peak: 0.13, delay: 0.1 });
        tone({ type: 'triangle', freq: 783.99, dur: 0.16, peak: 0.03, delay: 0.1 });
        break;
      case 'error':
        // Low, muted thud; no buzz and no alarm.
        tone({ type: 'sine', freq: 160, endFreq: 110, dur: 0.18, peak: 0.12 });
        tone({ type: 'triangle', freq: 80, dur: 0.16, peak: 0.04 });
        break;
      case 'toggleOn':
        tone({ type: 'sine', freq: 620, dur: 0.06, peak: 0.1 });
        break;
      case 'toggleOff':
        tone({ type: 'sine', freq: 470, dur: 0.07, peak: 0.1 });
        break;
      case 'hover':
        break;
      default:
        break;
    }
  }

  async function play(name) {
    if (muted) {
      log('play skipped (muted)', name);
      return false;
    }
    const c = ensureContext();
    if (!c) return false;
    if (c.state !== 'running') {
      const ok = await unlock();
      if (!ok) {
        log('play skipped (context not running)', name, c.state);
        return false;
      }
    }
    schedule(name);
    log('play', name, { state: c.state, volume: cfg.volume, muted: muted });
    return true;
  }

  function setMuted(next) {
    muted = !!next;
    if (muted) log('muted');
    else log('unmuted');
    return muted;
  }

  function setVolume(value) {
    const v = Math.max(0, Math.min(1, Number(value)));
    if (!Number.isFinite(v)) return cfg.volume;
    cfg.volume = v;
    if (master) master.gain.value = v;
    log('volume', v);
    return v;
  }

  window.FeedbackSounds = {
    play: play,
    unlock: unlock,
    setMuted: setMuted,
    isMuted: function () { return muted; },
    setVolume: setVolume,
    get volume() { return cfg.volume; },
    get contextState() { return ctx ? ctx.state : 'none'; }
  };

  if (AudioCtor) listenForUnlock();
  else log('Web Audio unavailable; sounds disabled');
})();
