(() => {
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const startBtn = document.getElementById("startBtn");

  const GRID = 20;                 // cells per row/column
  const CELL = canvas.width / GRID; // pixel size of one cell
  const SPEED = 110;               // ms per step (lower = faster)

  // Read CSS colors so the board matches the stylesheet.
  const css = getComputedStyle(document.documentElement);
  const colors = {
    gridA: css.getPropertyValue("--grid-a").trim(),
    gridB: css.getPropertyValue("--grid-b").trim(),
    snake: css.getPropertyValue("--snake").trim(),
    head: css.getPropertyValue("--snake-head").trim(),
    food: css.getPropertyValue("--food").trim(),
  };

  let snake, dir, nextDir, food, score, best = 0;
  let timer = null;
  // state: "idle" (pre-game/game over), "running", "paused"
  let state = "idle";
  let animTime = 0;

  // Lightweight render loop so the tongue keeps flicking between game ticks.
  function animate(ts) {
    animTime = ts;
    draw();
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  function reset() {
    snake = [
      { x: 8, y: 10 },
      { x: 7, y: 10 },
      { x: 6, y: 10 },
    ];
    dir = { x: 1, y: 0 };
    nextDir = dir;
    score = 0;
    scoreEl.textContent = "0";
    placeFood();
    draw();
  }

  function placeFood() {
    do {
      food = {
        x: Math.floor(Math.random() * GRID),
        y: Math.floor(Math.random() * GRID),
      };
    } while (snake.some((s) => s.x === food.x && s.y === food.y));
  }

  function step() {
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    // Wall or self collision ends the game.
    const hitWall =
      head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID;
    const hitSelf = snake.some((s) => s.x === head.x && s.y === head.y);
    if (hitWall || hitSelf) {
      endGame();
      return;
    }

    snake.unshift(head);

    if (head.x === food.x && head.y === food.y) {
      score += 1;
      scoreEl.textContent = String(score);
      placeFood();
    } else {
      snake.pop();
    }

    draw();
  }

  function draw() {
    // Checkerboard background.
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? colors.gridA : colors.gridB;
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }

    // Food with a soft glow.
    ctx.save();
    ctx.shadowColor = colors.food;
    ctx.shadowBlur = 14;
    ctx.fillStyle = colors.food;
    roundedCell(food.x, food.y, 0.5);
    ctx.restore();

    // Snake.
    snake.forEach((seg, i) => {
      // The final segment renders as a tapering tail when there's a body to point away from.
      if (i === snake.length - 1 && snake.length > 1) {
        drawTail(seg, snake[i - 1]);
        return;
      }
      ctx.fillStyle = i === 0 ? colors.head : colors.snake;
      roundedCell(seg.x, seg.y, 0.32);
    });

    // Eyes on the head, facing the current direction.
    drawTongue(snake[0], dir);
    drawEyes(snake[0], dir);
  }

  // A forked tongue that flicks out from the front of the head on a gentle cycle.
  function drawTongue(head, facing) {
    // Flick amount oscillates 0..1; mostly retracted, with quick darts out.
    const cycle = (animTime % 1400) / 1400;        // 0..1 over 1.4s
    const flick = Math.max(0, Math.sin(cycle * Math.PI * 2)) ** 3;
    const cx = head.x * CELL + CELL / 2 + facing.x * CELL * 0.42;
    const cy = head.y * CELL + CELL / 2 + facing.y * CELL * 0.42;
    const perp = { x: -facing.y, y: facing.x };
    const len = CELL * (0.18 + 0.34 * flick); // how far it pokes out
    const fork = CELL * 0.12;                  // half-width of the fork
    const split = len * 0.45;                  // where the fork begins

    const sx = cx + facing.x * split;
    const sy = cy + facing.y * split;
    const tipX = cx + facing.x * len;
    const tipY = cy + facing.y * len;

    ctx.strokeStyle = "#ff3b6b";
    ctx.lineWidth = CELL * 0.07;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(sx, sy);
    ctx.lineTo(tipX + perp.x * fork, tipY + perp.y * fork);
    ctx.moveTo(sx, sy);
    ctx.lineTo(tipX - perp.x * fork, tipY - perp.y * fork);
    ctx.stroke();
  }

  function drawEyes(head, facing) {
    const cx = head.x * CELL + CELL / 2;
    const cy = head.y * CELL + CELL / 2;
    // Perpendicular axis to space the two eyes apart.
    const perp = { x: -facing.y, y: facing.x };
    const forward = CELL * 0.18; // shift toward the front
    const spread = CELL * 0.22;  // gap between the eyes
    const eyeR = CELL * 0.13;
    const pupilR = eyeR * 0.55;

    for (const s of [-1, 1]) {
      const ex = cx + facing.x * forward + perp.x * spread * s;
      const ey = cy + facing.y * forward + perp.y * spread * s;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();
      // Pupil nudged toward the direction of travel.
      ctx.fillStyle = "#1c2238";
      ctx.beginPath();
      ctx.arc(ex + facing.x * eyeR * 0.35, ey + facing.y * eyeR * 0.35, pupilR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTail(tail, prev) {
    const cx = tail.x * CELL + CELL / 2;
    const cy = tail.y * CELL + CELL / 2;
    // Unit-ish direction from the tail toward the body segment ahead of it.
    const dx = prev.x - tail.x;
    const dy = prev.y - tail.y;
    const half = CELL / 2 - 1;
    // Base sits on the body side; tip pokes out the opposite side.
    const bx = cx + dx * half;
    const by = cy + dy * half;
    const tx = cx - dx * half;
    const ty = cy - dy * half;
    // Perpendicular offset spreads the base corners apart.
    const px = -dy * half;
    const py = dx * half;

    ctx.fillStyle = colors.snake;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(bx + px, by + py);
    ctx.lineTo(bx - px, by - py);
    ctx.lineTo(tx, ty);
    ctx.closePath();
    ctx.fill();
  }

  function roundedCell(cx, cy, radiusFactor) {
    const pad = 1;
    const x = cx * CELL + pad;
    const y = cy * CELL + pad;
    const size = CELL - pad * 2;
    const r = size * radiusFactor;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, r);
    ctx.fill();
  }

  function run() {
    state = "running";
    overlay.classList.add("is-hidden");
    clearInterval(timer);
    timer = setInterval(step, SPEED);
  }

  function start() {
    reset();
    run();
  }

  function endGame() {
    state = "idle";
    clearInterval(timer);
    timer = null;
    best = Math.max(best, score);
    bestEl.textContent = String(best);
    overlayTitle.textContent = "Game Over";
    overlayText.textContent = `You scored ${score}. Press Play to try again.`;
    startBtn.textContent = "Play again";
    overlay.classList.remove("is-hidden");
  }

  function pause() {
    state = "paused";
    clearInterval(timer);
    timer = null;
    overlayTitle.textContent = "Paused";
    overlayText.textContent = "Press Space or Resume to continue.";
    startBtn.textContent = "Resume";
    overlay.classList.remove("is-hidden");
  }

  // Single entry point for Space and the on-screen button.
  function primaryAction() {
    if (state === "running") pause();
    else if (state === "paused") run();
    else start();
  }

  function setDirection(x, y) {
    // Prevent reversing directly into the snake's neck.
    if (x === -dir.x && y === -dir.y) return;
    nextDir = { x, y };
  }

  document.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key.toLowerCase()) || "wasd".includes(k)) {
      e.preventDefault();
    }
    switch (k) {
      case "arrowup": case "w": setDirection(0, -1); break;
      case "arrowdown": case "s": setDirection(0, 1); break;
      case "arrowleft": case "a": setDirection(-1, 0); break;
      case "arrowright": case "d": setDirection(1, 0); break;
      case " ": primaryAction(); break;
      case "escape": if (state === "running") pause(); break;
    }
  });

  startBtn.addEventListener("click", primaryAction);

  reset();
})();
