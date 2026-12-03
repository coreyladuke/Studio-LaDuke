/* Original sound synthesis for Mortal KomPlant. No recordings or dependencies. */
(() => {
  "use strict";
  if (window.KomplantSound) return;
  try { if (window.parent !== window && window.parent.KomplantSound) return; } catch {}
  const pref = "studio.komplant.sound.enabled.v1";
  let enabled = true;
  try { enabled = localStorage.getItem(pref) !== "false"; } catch {}
  let context, volume, noiseBuffer;

  function unlock() {
    if (!enabled) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!context) {
        context = new Audio();
        volume = context.createGain();
        volume.gain.value = .34;
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -20;
        compressor.ratio.value = 4;
        volume.connect(compressor);
        compressor.connect(context.destination);
        noiseBuffer = context.createBuffer(1, context.sampleRate * .24, context.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        let seed = 510497;
        for (let i = 0; i < data.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          data[i] = seed / 2147483648 - 1;
        }
      }
      if (context.state === "suspended" || context.state === "interrupted") {
        context.resume().catch(() => {});
      }
    } catch {}
  }

  function pitch(t, a, b, d, g, type = "triangle") {
    const wave = context.createOscillator();
    const envelope = context.createGain();
    wave.type = type;
    wave.frequency.setValueAtTime(a, t);
    wave.frequency.exponentialRampToValueAtTime(b, t + d * .91);
    envelope.gain.setValueAtTime(.001, t);
    envelope.gain.linearRampToValueAtTime(g, t + Math.min(.009, d * .15));
    envelope.gain.exponentialRampToValueAtTime(.001, t + d);
    wave.connect(envelope);
    envelope.connect(volume);
    wave.onended = () => { wave.disconnect(); envelope.disconnect(); };
    wave.start(t);
    wave.stop(t + d + .008);
  }

  function crunch(t, a, b, d, g, q = .7) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = noiseBuffer;
    filter.type = "bandpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(a, t);
    filter.frequency.exponentialRampToValueAtTime(b, t + d);
    envelope.gain.setValueAtTime(.001, t);
    envelope.gain.linearRampToValueAtTime(g, t + .007);
    envelope.gain.exponentialRampToValueAtTime(.001, t + d);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(volume);
    source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
    source.start(t);
    source.stop(t + d);
  }

  function melody(t, notes, step, type = "square", loudness = .105) {
    notes.forEach((hz, i) => pitch(t + step * i, hz, hz * .994, step * .92, loudness, type));
  }

  const sounds = {
    coin(t) { pitch(t, 1300, 890, .058, .072, "square"); pitch(t + .032, 1700, 1200, .083, .048); crunch(t, 6500, 3800, .11, .10); },
    round(t) { melody(t, [165, 220, 330], .084, "square"); pitch(t, 82, 81, .25, .16); },
    fight(t) { melody(t, [196, 247, 392], .066, "sawtooth"); pitch(t + .125, 98, 75, .18, .18); },
    pot(t) { pitch(t, 235, 680, .15, .119, "square"); crunch(t + .008, 2200, 750, .16, .15); },
    leaf(t) { crunch(t, 735, 4900, .115, .216, 1.3); pitch(t, 240, 150, .09, .067, "sawtooth"); },
    root(t) { pitch(t, 56, 73, .19, .205, "triangle"); crunch(t + .025, 220, 1140, .19, .23); },
    block(t) { pitch(t, 680, 355, .12, .13, "square"); pitch(t + .015, 970, 710, .09, .062); },
    charge(t) { melody(t, [220, 277, 330, 440, 554], .057, "triangle", .13); },
    dodge(t) { crunch(t, 2280, 800, .136, .16); pitch(t, 440, 187, .09, .08, "triangle"); },
    razor(t) {
      for (let i = 0; i < 5; i++) crunch(t + .06 * i, 3600 + 280 * i, 1250, .125, .16);
      pitch(t, 160, 410, .21, .11, "sawtooth");
    },
    bite(t) { crunch(t, 1250, 220, .09, .20); pitch(t, 182, 53, .094, .12, "square"); },
    acid(t) { [840, 464, 633].forEach((hz, i) => pitch(t + .035 * i, hz, hz * .55, .12, .088, "triangle")); },
    vine(t) { crunch(t, 395, 5000, .12, .18, 1.35); pitch(t, 260, 620, .11, .07, "sawtooth"); },
    hit(t) { pitch(t, 136, 48, .145, .205, "triangle"); crunch(t, 1690, 430, .12, .24); },
    guardHit(t) { pitch(t, 690, 205, .125, .14, "square"); crunch(t, 3800, 1150, .105, .09); },
    miss(t) { pitch(t, 315, 140, .11, .049, "triangle"); },
    finishReady(t) { melody(t, [147, 139, 110], .125, "sawtooth"); pitch(t, 55, 44, .4, .14); },
    finish(t) {
      for (let i = 0; i < 6; i++) {
        crunch(t + .097 * i, 3400 + i * 340, 460, .11, .18);
        pitch(t + .097 * i, 474 + i * 72, 112, .105, .095, "sawtooth");
      }
    },
    smash(t) { pitch(t, 112, 31, .23, .22); crunch(t, 3100, 270, .225, .27); },
    win(t) { melody(t, [262, 330, 392, 523, 659], .095, "square"); pitch(t + .285, 131, 131, .27, .11); },
    lose(t) { melody(t, [330, 262, 208, 131], .116, "triangle", .145); pitch(t, 110, 49, .42, .10); },
  };

  function play(name) {
    if (!enabled || !context || context.state !== "running" || document.hidden) return;
    if (typeof sounds[name] !== "function") return;
    sounds[name](context.currentTime + .012);
  }

  function toggle() {
    enabled = !enabled;
    try { localStorage.setItem(pref, String(enabled)); } catch {}
    if (enabled) unlock();
    if (context) volume.gain.setTargetAtTime(enabled ? .34 : 0, context.currentTime, .012);
    return enabled;
  }

  function mount(button, keyboard) {
    if (!button) return;
    function refresh() {
      button.setAttribute("aria-pressed", String(!enabled));
      button.title = enabled ? "Mute sound (M)" : "Unmute sound (M)";
      button.querySelector("[data-sound-label]").textContent = enabled ? "SOUND" : "MUTED";
    }
    button.addEventListener("click", () => { toggle(); refresh(); });
    keyboard.addEventListener("keydown", (event) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.key.toLowerCase() !== "m") return;
      if (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
      event.preventDefault();
      toggle();
      refresh();
    });
    refresh();
  }

  // Tap release is needed by mobile Safari; pointerdown covers desktop controls.
  for (const kind of ["pointerdown", "touchend", "click", "keydown"]) {
    document.addEventListener(kind, event => { if (event.isTrusted) unlock(); }, {capture: true, passive: true});
  }
  window.KomplantSound = { unlock, play, mount };
})();
