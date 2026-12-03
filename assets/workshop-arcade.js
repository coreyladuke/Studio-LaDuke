/* The cabinet has its own room sound; it never starts before a user gesture. */
(() => {
  const cabinet = document.querySelector(".arcade-hotspot");
  const room = document.querySelector(".scene-viewport");
  const stereo = document.querySelector("#workshopStereo");
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!cabinet || !room || !Audio) return;

  let audio, idle, entering = false;
  function unlock() {
    try {
      audio ||= new Audio();
      if (audio.state === "suspended") audio.resume().catch(() => {});
    } catch {}
    if (audio && !idle) scheduleAttract();
  }

  function note(at, hz, tailHz, seconds, volume, type = "triangle") {
    const source = audio.createOscillator();
    const gain = audio.createGain();
    source.type = type;
    source.frequency.setValueAtTime(hz, at);
    source.frequency.exponentialRampToValueAtTime(tailHz, at + seconds);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + .007);
    gain.gain.exponentialRampToValueAtTime(.0001, at + seconds);
    source.connect(gain).connect(audio.destination);
    source.start(at);
    source.stop(at + seconds + .01);
  }

  function insertQuarter() {
    const at = audio.currentTime + .014;
    // Offset metallic strikes into a short chute rattle, followed by the credit relay.
    [[0,1470,.063,.065],[.041,2130,.053,.036],[.083,1190,.076,.058],[.119,680,.052,.048]].forEach(([lag,hz,len,vol]) => {
      note(at + lag,hz,hz * .85,len,vol);
      note(at + lag,231,92,len * .65,vol * .33,"sine");
    });
    note(at + .195,523.25,521,.082,.025,"square");
    note(at + .267,783.99,780,.10,.029,"square");
  }

  function scheduleAttract() {
    idle = window.setTimeout(() => {
      if (!entering && audio.state === "running" && !document.hidden && !room.inert && stereo?.paused !== false &&
          !document.querySelector("#viewer.open, #memoryModal[open]")) {
        const {left,right} = cabinet.getBoundingClientRect();
        if (Math.min(innerWidth,right) - Math.max(0,left) > 26) {
          const t = audio.currentTime + .015;
          [392,523,659].forEach((hz,i) => note(t + i * .083,hz,hz * .997,.080,.013,"square"));
        }
      }
      scheduleAttract();
    }, 38000 + Math.random() * 23000);
  }

  // Click fires for taps and keyboard activation but not when dragging the room.
  room.addEventListener("click", e => { if (e.isTrusted) unlock(); });
  cabinet.addEventListener("click", e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (entering) { e.preventDefault(); return; }
    unlock();
    if (!audio || audio.state === "closed" || audio.state === "interrupted") return;
    e.preventDefault();
    entering = true;
    cabinet.dataset.credit = "accepted";
    try { insertQuarter(); } catch {}
    window.setTimeout(() => location.assign(cabinet.href), 390);
  });
  window.addEventListener("pageshow", () => {
    entering = false;
    delete cabinet.dataset.credit;
  });
})();
