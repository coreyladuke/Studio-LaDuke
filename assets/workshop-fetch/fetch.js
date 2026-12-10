(() => {
  "use strict";
  const room = document.getElementById("workshop");
  if (!room) return;
  const asset = new URL(".", document.currentScript.src);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const ballButton = Object.assign(document.createElement("button"), {
    type: "button",
    className: "finn-fetch-ball"
  });
  ballButton.setAttribute("aria-label", "Throw Finn’s tennis ball");
  const canvas = Object.assign(document.createElement("canvas"), {
    className: "finn-fetch-layer", width: 1536, height: 1024, hidden: true
  });
  canvas.setAttribute("aria-hidden", "true");
  const status = Object.assign(document.createElement("span"), {className: "finn-fetch-status"});
  status.setAttribute("role", "status");
  room.append(canvas, ballButton, status);

  const paint = canvas.getContext("2d");
  if (!paint) { ballButton.remove(); return; }
  const load = (path) => new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(path));
    im.src = new URL(path, asset).href;
  });
  let art;
  function getArt() {
    if (!art) art = Promise.all([
      load("bed-ball-clean.webp"),
      load("finn-strides.webp"),
      load("ball.png")
    ]).catch(error => { art = undefined; throw error; });
    return art;
  }
  window.addEventListener("load", () => {
    if ("requestIdleCallback" in window) requestIdleCallback(() => getArt().catch(() => {}));
  }, {once: true});
  ballButton.addEventListener("pointerenter", () => getArt().catch(() => {}), {once: true});
  ballButton.addEventListener("focus", () => getArt().catch(() => {}), {once: true});

  const lerp = (a, b, x) => a + (b - a) * x;
  const clamp = (p) => Math.max(0, Math.min(1, p));
  const smooth = (p) => p * p * (3 - 2 * p);
  const coord = (a, b, p) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p)];
  // These floor coordinates use the pixels of both registered room plates, not viewport coordinates.
  // Clear aisle only: Finn exits the right lip of his bed and runs between the bench and tool cart.
  const home = [330, 905], landing = [485, 918], turn = [593, 803], reach = [620, 722];
  const ballHome = [491, 909], ballLand = [661, 731], ballStop = [681, 720];
  const total = 4320;
  let running = false;
  let frame = 0;
  let finishTimer = 0;
  let attempt = 0;
  let completed = 0;
  // Keep the approved landing point and floor route; vary only the vertical bounce.
  const throws = Object.freeze([315, 236, 392, 280]);
  let arc = throws[0];
  const returns = ["Finn brought the ball back. Throw it again whenever you like.", "A perfect retrieval. Finn would like another round.", "Finn has never heard the phrase 'last throw'.", "Ball returned. The tennis-ball department is fully operational."];
  function finishFetch() {
    const message = returns[completed % returns.length];
    completed += 1;
    reset(message);
  }

  function shadow(x, y, rx, ry, opacity) {
    paint.save();
    paint.translate(x, y);
    paint.scale(rx, ry);
    const gradient = paint.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, "rgba(6, 4, 3, " + opacity + ")");
    gradient.addColorStop(.6, "rgba(6, 4, 3, " + opacity * .72 + ")");
    gradient.addColorStop(1, "rgba(6, 4, 3, 0)");
    paint.fillStyle = gradient;
    paint.fillRect(-1, -1, 2, 2);
    paint.restore();
  }

  function drawBall(ball, x, groundY, height, size, time) {
    shadow(x + 2, groundY + 4, size * .65, size * .31,
      .53 - Math.min(.38, height / 280));
    paint.save();
    paint.translate(x, groundY - height - size / 2);
    paint.rotate(time * .011);
    paint.drawImage(ball, -size / 2, -size / 2, size, size);
    paint.restore();
  }

  function drawFinn(sprites, x, y, phase, left, carrying, lift = 0, scaleAdjust = 1) {
    const scale = lerp(.66, 1, clamp((y - 712) / 205)) * scaleAdjust;
    const row = carrying ? 1 : 0;
    const width = 159 * scale, height = 110 * scale;
    shadow(x, y + 3, width * .48, height * .125, .45 - Math.min(.36, lift / 145));
    paint.save();
    paint.translate(x, y - lift);
    if (left) paint.scale(-1, 1);
    paint.filter = "brightness(.78) saturate(.78) sepia(.1)";
    paint.drawImage(sprites, phase * 256, row * 176, 256, 176,
      -width * .50, -height, width, height);
    paint.restore();
  }

  function paintMoment(time, [clean, sprites, ball], reduced) {
    paint.globalAlpha = 1;
    paint.clearRect(0, 0, canvas.width, canvas.height);
    // The original ball vanishes at release; the resting dog stays until it pushes off.
    // Each part is derived from the same masked and registered room-plate crop.
    paint.drawImage(clean, 350, 130, 100, 114, 435, 849, 100, 114);
    const liftOffOpacity = reduced ? 1 : clamp((time - 220) / 135);
    const settleOpacity = reduced ? 1 : clamp((total - time) / 135);
    const dogOpacity = Math.min(liftOffOpacity, settleOpacity);
    if (dogOpacity) {
      paint.save();
      paint.globalAlpha = dogOpacity;
      paint.drawImage(clean, 0, 0, 330, 250, 85, 719, 330, 250);
      paint.restore();
    }
    if (reduced) {
      drawFinn(sprites, turn[0], turn[1], 1, true, true);
      return;
    }
    const chaseStarted = 220;
    const backStarts = 2510;
    if (time < 930) {
      const p = clamp(time / 930);
      const [x, y] = coord(ballHome, ballLand, p);
      drawBall(ball, x, y, arc * p * (1 - p), lerp(34, 20, p), time);
    } else if (time < 1830) {
      const p = clamp((time - 930) / 410), q = clamp((time - 1340) / 490);
      const [x, y] = coord(ballLand, ballStop, clamp(p * .78 + q * .22));
      drawBall(ball, x, y, time < 1340 ? 95 * p * (1 - p) : 35 * q * (1 - q), 20, time);
    } else if (time < 2380) {
      drawBall(ball, ballStop[0], ballStop[1], 0, 20, time);
    }
    if (time < chaseStarted) return;
    paint.globalAlpha = dogOpacity;
    if (time < 810) {
      const p = smooth(clamp((time - chaseStarted) / 590));
      const [x, y] = coord(home, landing, p);
      drawFinn(sprites, x, y, p < .61 ? 0 : 1, false, false, 138 * p * (1 - p));
    } else if (time < 1710) {
      const p = clamp((time - 810) / 900), [x, y] = coord(landing, turn, smooth(p));
      drawFinn(sprites, x, y, Math.floor((time - 810) / 96) % 2, false, false, 7 * Math.abs(Math.sin(time / 97)));
    } else if (time < backStarts) {
      const p = smooth(clamp((time - 1710) / 570)), [x, y] = coord(turn, reach, p);
      drawFinn(sprites, x, y, time < 2130 ? Math.floor(time / 100) % 2 : 1, time >= 2440, time >= 2380);
    } else if (time < 3770) {
      const p = clamp((time - backStarts) / 1260);
      const [x, y] = p < .45 ? coord(reach, turn, p / .45) : coord(turn, landing, (p - .45) / .55);
      drawFinn(sprites, x, y, Math.floor((time - backStarts) / 104) % 2, true, true, 6 * Math.abs(Math.sin(time / 103)));
    } else {
      const p = smooth(clamp((time - 3770) / (total - 3770)));
      const [x, y] = coord(landing, home, p);
      drawFinn(sprites, x, y, p < .56 ? 0 : 1, true, true, 142 * p * (1 - p));
    }
    paint.globalAlpha = 1;
  }

  function reset(text) {
    ++attempt;
    running = false;
    cancelAnimationFrame(frame);
    clearTimeout(finishTimer);
    canvas.hidden = true;
    delete room.dataset.finnFetch;
    ballButton.removeAttribute("aria-disabled");
    if (text !== undefined) status.textContent = text;
  }

  async function start() {
    if (running) return;
    const current = ++attempt;
    running = true;
    ballButton.setAttribute("aria-disabled", "true");
    status.textContent = "Finn is ready to fetch.";
    let pictures;
    try { pictures = await getArt(); }
    catch { if (current === attempt) reset("Finn’s ball couldn’t load. Try again."); return; }
    if (current !== attempt) return;

    arc = throws[completed % throws.length];
    room.dataset.finnFetch = "running";
    canvas.hidden = false;
    status.textContent = motion.matches ? "Finn brings the tennis ball back." : "You throw the ball. Finn gives chase!";
    if (motion.matches) {
      paintMoment(2380, pictures, true);
      finishTimer = setTimeout(finishFetch, 1300);
      return;
    }
    const startedAt = performance.now();
    function tick(now) {
      if (current !== attempt) return;
      const time = now - startedAt;
      if (time >= total) {
        finishFetch();
        return;
      }
      paintMoment(time, pictures, false);
      frame = requestAnimationFrame(tick);
    }
    paintMoment(0, pictures, false);
    frame = requestAnimationFrame(tick);
  }
  ballButton.addEventListener("click", start);
  document.addEventListener("visibilitychange", () => {
    if (running && document.hidden) reset("");
  });
  motion.addEventListener("change", () => {
    if (running) reset("");
  });
})();
