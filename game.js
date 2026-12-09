"use strict";

(function () {
  var canvas = document.getElementById("gameCanvas");
  var ctx = canvas.getContext("2d");
  var stage = document.getElementById("stage");
  var overlay = document.getElementById("overlay");
  var overlayTitle = document.getElementById("overlayTitle");
  var overlayText = document.getElementById("overlayText");
  var overlayButton = document.getElementById("overlayButton");
  var scoreValue = document.getElementById("scoreValue");
  var bestValue = document.getElementById("bestValue");
  var leftBtn = document.getElementById("leftBtn");
  var rightBtn = document.getElementById("rightBtn");

  var W = 900;
  var H = 560;
  var GROUND = 542;
  var FONT = "";

  var COLORS = {
    skyTop: "#081422",
    skyBottom: "#173b56",
    skyFloor: "#0f2c42",
    moon: "#f4efd8",
    treeNear: "#0b2431",
    treeFar: "#12374a",
    snowGround: "#eef4f9",
    snowShade: "#d5e3ed",
    white: "#f8f5ef",
    red: "#c63a31",
    redDark: "#a22b25",
    skin: "#f3c9a2",
    dark: "#262b33",
    gold: "#e2b955",
    bubble: "#f7f9fc",
    bubbleEdge: "#cdd9e5",
    bubbleText: "#1b2836",
    flake: "#ffffff"
  };

  var MESSAGE_BANK = [
    "quick question",
    "per my last email",
    "can we hop on a call before the holidays?",
    "just circling back",
    "quick sync?",
    "let's take this offline",
    "any thoughts on this?",
    "EOD please",
    "adding one more thing",
    "gentle reminder",
    "sorry to chase",
    "five minutes?"
  ];

  var state = "ready";
  var score = 0;
  var best = 0;
  var elapsed = 0;
  var spawnTimer = 0.55;
  var messages = [];
  var walkPhase = 0;
  var last = 0;
  var keys = { left: false, right: false };
  var pointerTarget = null;
  var dragging = false;
  var stars = [];
  var flakes = [];
  var player = { x: 450, speed: 440 };

  try {
    var stored = Number(localStorage.getItem("holidayInboxBest"));
    if (isFinite(stored) && stored > 0) best = Math.floor(stored);
  } catch (err) {
    best = 0;
  }
  bestValue.textContent = String(best);

  function fontString() {
    var size = W < 560 ? 13 : 15;
    return "600 " + size + "px ui-sans-serif, system-ui, -apple-system, \"Segoe UI\", sans-serif";
  }

  function bubbleMetrics(text) {
    ctx.font = fontString();
    var maxW = Math.min(370, W - 48);
    return {
      w: Math.min(maxW, Math.round(ctx.measureText(text).width + 28)),
      h: W < 560 ? 32 : 36
    };
  }

  /* ---------- sizing ---------- */

  function buildScenery() {
    var area = (W * H) / (900 * 560);
    var starCount = Math.round(70 * area);
    var flakeCount = Math.round(130 * area);
    var i;

    stars = [];
    for (i = 0; i < Math.max(24, starCount); i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H * 0.58,
        r: Math.random() * 1.2 + 0.4,
        a: Math.random() * 0.5 + 0.25
      });
    }

    flakes = [];
    for (i = 0; i < Math.max(50, flakeCount); i++) {
      flakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.9 + 0.7,
        speed: 0.055 * H + Math.random() * 0.075 * H,
        sway: 4 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        alpha: Math.random() * 0.5 + 0.45,
        front: Math.random() > 0.86
      });
    }
  }

  function resizeWorld() {
    var dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    var cssW = Math.max(260, Math.round(stage.clientWidth));
    var cssH = Math.max(240, Math.round(stage.clientHeight));
    W = cssW;
    H = cssH;
    GROUND = H - 18;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    FONT = fontString();

    player.speed = W * 0.49;
    player.x = Math.max(34, Math.min(W - 34, player.x));

    for (var i = 0; i < messages.length; i++) {
      messages[i].baseX = Math.max(messages[i].w / 2 + 14, Math.min(W - messages[i].w / 2 - 14, messages[i].baseX));
      messages[i].x = messages[i].baseX;
    }

    buildScenery();
  }

  /* ---------- scenery ---------- */

  function drawBackground() {
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(0.62, COLORS.skyBottom);
    sky.addColorStop(1, COLORS.skyFloor);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    var i;
    for (i = 0; i < stars.length; i++) {
      var s = stars[i];
      ctx.globalAlpha = s.a;
      ctx.fillStyle = COLORS.flake;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    var moonR = Math.max(12, H * 0.048);
    var mx = W * 0.85;
    var my = H * 0.165;
    var glow = ctx.createRadialGradient(mx, my, 4, mx, my, moonR * 2.9);
    glow.addColorStop(0, "rgba(244, 239, 216, 0.30)");
    glow.addColorStop(1, "rgba(244, 239, 216, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, moonR * 2.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = COLORS.moon;
    ctx.beginPath();
    ctx.arc(mx, my, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(0, 0, 0, 0.06)";
    ctx.beginPath();
    ctx.arc(mx + moonR * 0.22, my - moonR * 0.22, moonR * 0.18, 0, Math.PI * 2);
    ctx.arc(mx - moonR * 0.3, my + moonR * 0.3, moonR * 0.15, 0, Math.PI * 2);
    ctx.fill();

    // distant hills
    var hillTop = H * 0.825;
    ctx.fillStyle = COLORS.treeFar;
    ctx.beginPath();
    ctx.moveTo(-10, hillTop + 8);
    ctx.quadraticCurveTo(W * 0.16, hillTop - 62, W * 0.34, hillTop);
    ctx.quadraticCurveTo(W * 0.52, hillTop - 54, W * 0.72, hillTop - 4);
    ctx.quadraticCurveTo(W * 0.88, hillTop - 46, W + 10, hillTop);
    ctx.lineTo(W + 10, H);
    ctx.lineTo(-10, H);
    ctx.closePath();
    ctx.fill();

    // pines, sized to the height of the scene
    var treeBase = H - 64;
    var treeDefs = [
      [0.055, 0.088],
      [0.13, 0.064],
      [0.8, 0.096],
      [0.885, 0.068],
      [0.95, 0.05]
    ];
    for (i = 0; i < treeDefs.length; i++) {
      drawPine(W * treeDefs[i][0], treeBase, H * treeDefs[i][1]);
    }

    drawSnowGround();
  }

  function drawPine(x, baseY, size) {
    ctx.fillStyle = COLORS.treeNear;
    ctx.beginPath();
    ctx.moveTo(x, baseY - size);
    ctx.lineTo(x + size * 0.52, baseY);
    ctx.lineTo(x - size * 0.52, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(238, 244, 249, 0.22)";
    ctx.beginPath();
    ctx.moveTo(x, baseY - size);
    ctx.lineTo(x + size * 0.2, baseY - size * 0.45);
    ctx.lineTo(x - size * 0.08, baseY - size * 0.34);
    ctx.closePath();
    ctx.fill();
  }

  function drawSnowGround() {
    var top = H - 56;
    ctx.fillStyle = COLORS.snowGround;
    ctx.beginPath();
    ctx.moveTo(0, top - 6);
    ctx.quadraticCurveTo(W * 0.14, top - 18, W * 0.29, top - 6);
    ctx.quadraticCurveTo(W * 0.43, top + 6, W * 0.58, top - 8);
    ctx.quadraticCurveTo(W * 0.74, top - 22, W * 0.86, top - 8);
    ctx.quadraticCurveTo(W * 0.94, top, W, top - 8);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = COLORS.snowShade;
    ctx.beginPath();
    ctx.moveTo(0, H - 16);
    ctx.quadraticCurveTo(W * 0.18, H - 26, W * 0.37, H - 16);
    ctx.quadraticCurveTo(W * 0.57, H - 6, W * 0.76, H - 18);
    ctx.quadraticCurveTo(W * 0.88, H - 26, W, H - 18);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawFlakes(frontPass) {
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      if (f.front !== frontPass) continue;
      ctx.globalAlpha = f.front ? f.alpha * 0.7 : f.alpha;
      ctx.fillStyle = COLORS.flake;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function moveFlakes(dt, time) {
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.speed * dt;
      f.x += Math.sin(f.phase + time * 0.9) * f.sway * dt;
      if (f.y > H + 4) {
        f.y = -6;
        f.x = Math.random() * W;
      }
      if (f.x < -6) f.x = W + 4;
      if (f.x > W + 6) f.x = -4;
    }
  }

  /* ---------- Santa ---------- */

  function roundRect(x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawSanta(cx, feetY, moving) {
    ctx.save();
    ctx.translate(cx, feetY);

    ctx.fillStyle = "rgba(8, 20, 34, 0.32)";
    ctx.beginPath();
    ctx.ellipse(0, 1, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    var bounce = moving ? Math.abs(Math.sin(walkPhase)) * 2 : 0;
    ctx.translate(0, -bounce);
    ctx.scale(0.72, 0.72);

    // boots
    ctx.fillStyle = COLORS.dark;
    roundRect(-20, -12, 17, 12, 5);
    ctx.fill();
    roundRect(3, -12, 17, 12, 5);
    ctx.fill();

    // coat
    ctx.fillStyle = COLORS.red;
    roundRect(-25, -58, 50, 48, 17);
    ctx.fill();
    ctx.fillStyle = COLORS.redDark;
    roundRect(12, -54, 13, 40, 11);
    ctx.fill();

    // fur hem
    ctx.fillStyle = COLORS.white;
    roundRect(-25, -22, 50, 9, 4.5);
    ctx.fill();

    // arms and mittens
    ctx.fillStyle = COLORS.red;
    ctx.beginPath();
    ctx.ellipse(-25, -41, 7, 13, 0.16, 0, Math.PI * 2);
    ctx.ellipse(25, -41, 7, 13, -0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.white;
    ctx.beginPath();
    ctx.arc(-27, -31, 5.2, 0, Math.PI * 2);
    ctx.arc(27, -31, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // belt
    ctx.fillStyle = COLORS.dark;
    roundRect(-25, -37, 50, 10, 3);
    ctx.fill();
    ctx.fillStyle = COLORS.gold;
    roundRect(-7, -37, 14, 10, 2);
    ctx.fill();
    ctx.fillStyle = COLORS.dark;
    roundRect(-2.5, -34, 5, 4, 1);
    ctx.fill();

    // head
    ctx.fillStyle = COLORS.skin;
    ctx.beginPath();
    ctx.arc(0, -70, 13.5, 0, Math.PI * 2);
    ctx.fill();

    // beard
    ctx.fillStyle = COLORS.white;
    ctx.beginPath();
    ctx.ellipse(0, -60, 13.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -55, 8, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // moustache and nose
    ctx.beginPath();
    ctx.ellipse(-4.6, -66, 5, 3.4, -0.12, 0, Math.PI * 2);
    ctx.ellipse(4.6, -66, 5, 3.4, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.skin;
    ctx.beginPath();
    ctx.arc(0, -68.5, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // eyes
    ctx.fillStyle = COLORS.dark;
    ctx.beginPath();
    ctx.arc(-4.4, -73.5, 1.7, 0, Math.PI * 2);
    ctx.arc(4.4, -73.5, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // hat
    ctx.fillStyle = COLORS.white;
    roundRect(-15.5, -82, 31, 7.5, 3.75);
    ctx.fill();
    ctx.fillStyle = COLORS.red;
    ctx.beginPath();
    ctx.moveTo(-13, -81);
    ctx.quadraticCurveTo(-9, -94, 3, -99);
    ctx.quadraticCurveTo(9, -102, 11, -97);
    ctx.quadraticCurveTo(6, -90, 13, -81);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.white;
    ctx.beginPath();
    ctx.arc(10.5, -99.5, 5.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /* ---------- messages ---------- */

  function spawnBubble() {
    var text = MESSAGE_BANK[Math.floor(Math.random() * MESSAGE_BANK.length)];
    var size = bubbleMetrics(text);
    var margin = size.w / 2 + 16;
    var x = margin + Math.random() * Math.max(1, W - margin * 2);
    messages.push({
      text: text,
      x: x,
      baseX: x,
      y: -size.h,
      w: size.w,
      h: size.h,
      speed: H * (0.21 + Math.random() * 0.07),
      phase: Math.random() * Math.PI * 2,
      swayAmp: Math.min(16, W * 0.018)
    });
  }

  function drawBubble(m) {
    var x = m.x - m.w / 2;
    var y = m.y - m.h / 2;
    var r = 12;

    ctx.save();
    ctx.shadowColor = "rgba(3, 10, 20, 0.35)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = COLORS.bubble;
    roundRect(x, y, m.w, m.h, r);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = COLORS.bubble;
    ctx.beginPath();
    ctx.moveTo(x + 18, y + m.h - 1.5);
    ctx.lineTo(x + 32, y + m.h - 1.5);
    ctx.lineTo(x + 20, y + m.h + 7);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = COLORS.bubbleEdge;
    ctx.lineWidth = 1.4;
    roundRect(x, y, m.w, m.h, r);
    ctx.stroke();

    ctx.fillStyle = COLORS.bubbleText;
    ctx.font = fontString();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(m.text, m.x, m.y + 1, m.w - 16);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  /* ---------- game flow ---------- */

  function setScore(value) {
    score = value;
    scoreValue.textContent = String(score);
  }

  function resetRun() {
    messages = [];
    setScore(0);
    elapsed = 0;
    spawnTimer = 0.55;
    walkPhase = 0;
    pointerTarget = null;
    keys.left = false;
    keys.right = false;
    player.x = W / 2;
  }

  function startRun() {
    if (state === "playing") return;
    resetRun();
    state = "playing";
    overlay.hidden = true;
    last = performance.now();
    try {
      overlayButton.blur();
    } catch (err) {
      /* focus handling is optional */
    }
  }

  function endRun() {
    state = "over";
    keys.left = false;
    keys.right = false;
    pointerTarget = null;

    var isBest = score > best;
    if (isBest) {
      best = score;
      bestValue.textContent = String(best);
      try {
        localStorage.setItem("holidayInboxBest", String(best));
      } catch (err) {
        /* storage may be blocked */
      }
    }

    overlayTitle.textContent = "You've been added to another meeting.";
    var line = "You dodged " + score + (score === 1 ? " message" : " messages") + ".";
    line += isBest ? " That is a new best." : " Best so far: " + best + ".";
    overlayText.textContent = line;
    overlayButton.textContent = "Try again";
    overlay.hidden = false;
    overlayButton.focus();
  }

  function hitbox() {
    return {
      left: player.x - 19,
      right: player.x + 19,
      top: GROUND - 70,
      bottom: GROUND - 6
    };
  }

  function update(dt, time) {
    elapsed += dt;

    var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    var moving = false;

    if (dir !== 0) {
      pointerTarget = null;
      player.x += dir * player.speed * dt;
      moving = true;
    } else if (pointerTarget !== null) {
      var diff = pointerTarget - player.x;
      var step = player.speed * 1.5 * dt;
      if (Math.abs(diff) <= step) {
        player.x = pointerTarget;
      } else {
        player.x += Math.sign(diff) * step;
        moving = true;
      }
    }

    player.x = Math.max(34, Math.min(W - 34, player.x));
    walkPhase += moving ? dt * 13 : 0;

    var difficulty = Math.min(1, elapsed / 75);
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnBubble();
      spawnTimer = 1.22 - 0.74 * difficulty + Math.random() * 0.3;
    }

    var box = hitbox();
    for (var i = messages.length - 1; i >= 0; i--) {
      var m = messages[i];
      m.y += (m.speed + H * 0.12 * difficulty) * dt;
      m.x = m.baseX + Math.sin(m.phase + time * 1.3) * m.swayAmp;

      var ml = m.x - m.w / 2 + 2;
      var mr = m.x + m.w / 2 - 2;
      var mt = m.y - m.h / 2 + 2;
      var mb = m.y + m.h / 2 - 2;

      if (mr > box.left && ml < box.right && mb > box.top && mt < box.bottom) {
        endRun();
        return;
      }

      if (m.y - m.h / 2 > GROUND + 4) {
        messages.splice(i, 1);
        setScore(score + 1);
      }
    }
  }

  function drawScene(time, moving) {
    drawBackground();
    drawFlakes(false);

    for (var i = 0; i < messages.length; i++) {
      drawBubble(messages[i]);
    }

    drawSanta(player.x, GROUND, moving);
    drawFlakes(true);
  }

  function frame(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    var time = now / 1000;

    moveFlakes(dt, time);

    var moving = false;
    if (state === "playing") {
      moving = keys.left || keys.right || pointerTarget !== null;
      update(dt, time);
      if (state !== "playing") moving = false;
    }

    drawScene(time, moving);
    requestAnimationFrame(frame);
  }

  /* ---------- input ---------- */

  function handleKey(event, down) {
    var key = event.key;
    var isLeft = key === "ArrowLeft" || key === "a" || key === "A";
    var isRight = key === "ArrowRight" || key === "d" || key === "D";

    if (isLeft || isRight) {
      event.preventDefault();
      if (isLeft) keys.left = down;
      if (isRight) keys.right = down;
      if (down && state !== "playing") startRun();
    } else if (down && (key === " " || key === "Enter") && state !== "playing") {
      startRun();
    }
  }

  window.addEventListener("keydown", function (event) {
    handleKey(event, true);
  });

  window.addEventListener("keyup", function (event) {
    handleKey(event, false);
  });

  window.addEventListener("blur", function () {
    keys.left = false;
    keys.right = false;
    dragging = false;
  });

  function pointerX(event) {
    var rect = stage.getBoundingClientRect();
    var x = ((event.clientX - rect.left) / rect.width) * W;
    return Math.max(34, Math.min(W - 34, x));
  }

  stage.addEventListener("pointerdown", function (event) {
    if (state !== "playing") return;
    dragging = true;
    pointerTarget = pointerX(event);
    try {
      stage.setPointerCapture(event.pointerId);
    } catch (err) {
      /* pointer capture is optional */
    }
  });

  stage.addEventListener("pointermove", function (event) {
    if (!dragging || state !== "playing") return;
    pointerTarget = pointerX(event);
  });

  stage.addEventListener("pointerup", function () {
    dragging = false;
  });

  stage.addEventListener("pointercancel", function () {
    dragging = false;
  });

  function hold(button, side) {
    button.addEventListener("pointerdown", function (event) {
      event.preventDefault();
      if (state !== "playing") startRun();
      keys[side] = true;
      pointerTarget = null;
    });
    function release() {
      keys[side] = false;
    }
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("pointerleave", release);
  }

  hold(leftBtn, "left");
  hold(rightBtn, "right");

  overlayButton.addEventListener("click", function () {
    startRun();
  });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resizeWorld, 140);
  });

  resizeWorld();
  requestAnimationFrame(frame);
})();
