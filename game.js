"use strict";

/* Save my Rupiah — game Flappy Bird versi chart kurs USD/IDR.
   Naik = rupiah menguat (kurs turun, garis hijau).
   Turun = dolar menguat (kurs naik, garis merah). */

const W = 420;
const H = 640;
const START_RATE = 18390.6;
const RATE_TOP = 17500;    // kurs di gridline atas
const RATE_BOTTOM = 18500; // kurs di gridline bawah
const GRID_TOP_Y = 70;
const GRID_BOTTOM_Y = 580;
const DOT_X = 130;
const DOT_R = 13;
const GRAVITY = 1500;      // px/detik^2
const FLAP_VY = -460;      // px/detik
const PIPE_W = 74;

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);
const els = {
  hud: $("hud"), score: $("score"), kurs: $("kursPill"), trend: $("trendPill"),
  saldo: $("saldoPill"), menu: $("menu"), menuMeta: $("menuMeta"),
  pauseOverlay: $("pauseOverlay"), pauseKurs: $("pauseKurs"),
  gameOver: $("gameOverOverlay"), reason: $("gameOverReason"),
  finalScore: $("finalScore"), bestScore: $("bestScore"),
  finalKurs: $("finalKurs"), finalSaldo: $("finalSaldo"), finalRank: $("finalRank"),
  footer: $("footer"), muteBtn: $("muteBtn"),
};

const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const fmtRate = (n) => "Rp" + fmt(n);
const rateAtY = (y) =>
  RATE_TOP + ((y - GRID_TOP_Y) / (GRID_BOTTOM_Y - GRID_TOP_Y)) * (RATE_BOTTOM - RATE_TOP);
const yAtRate = (rate) =>
  GRID_TOP_Y + ((rate - RATE_TOP) / (RATE_BOTTOM - RATE_TOP)) * (GRID_BOTTOM_Y - GRID_TOP_Y);

let state = "menu"; // menu | playing | paused | over
let dot, pipes, trail, floaters, score, saldo, weakTime, spawnTimer, scrollX, lastTs;
let best = Number(localStorage.getItem("smr-best") || 0);
let muted = localStorage.getItem("smr-muted") === "1";

function resetRun() {
  dot = { y: yAtRate(START_RATE), vy: 0 };
  pipes = [];
  trail = [];
  floaters = [];
  score = 0;
  saldo = 0;
  weakTime = 0;
  spawnTimer = 1.1; // pipa pertama agak belakangan
  scrollX = 0;
}

function rankFor(s) {
  if (s >= 35) return "Gubernur BI";
  if (s >= 20) return "Direktur BI";
  if (s >= 10) return "Analis BI";
  if (s >= 5) return "Staf BI";
  return "Magang BI";
}

/* ---------- Suara (WebAudio) ---------- */
let audioCtx = null;
function beep(freq, dur, type = "sine", gain = 0.08) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch (_) { /* suara opsional */ }
}

/* ---------- Alur game ---------- */
function showMenu() {
  state = "menu";
  resetRun();
  els.menu.hidden = false;
  els.hud.hidden = true;
  els.pauseOverlay.hidden = true;
  els.gameOver.hidden = true;
  els.menuMeta.textContent = `Skor terbaik: ${best} · 1 USD = Rp18.390,60`;
  els.footer.textContent = "Ketuk / Spasi buat naik — lepas biar kursnya turun sendiri.";
  draw(0);
}

function startGame() {
  resetRun();
  state = "playing";
  els.menu.hidden = true;
  els.gameOver.hidden = true;
  els.pauseOverlay.hidden = true;
  els.hud.hidden = false;
  flap();
}

function flap() {
  if (state !== "playing") return;
  dot.vy = FLAP_VY;
  beep(620, 0.09, "triangle");
}

function pauseGame() {
  if (state !== "playing") return;
  state = "paused";
  els.pauseKurs.textContent = `Kurs tertahan di ${fmtRate(rateAtY(dot.y))}`;
  els.pauseOverlay.hidden = false;
}

function resumeGame() {
  if (state !== "paused") return;
  state = "playing";
  els.pauseOverlay.hidden = true;
}

function gameOver(reason) {
  state = "over";
  beep(160, 0.35, "sawtooth", 0.06);
  if (score > best) {
    best = score;
    localStorage.setItem("smr-best", String(best));
  }
  const rate = rateAtY(dot.y);
  const delta = rate - START_RATE;
  els.reason.textContent = reason;
  els.finalScore.textContent = score;
  els.bestScore.textContent = best;
  els.finalKurs.textContent =
    `Kurs terakhir: 1 USD = ${fmtRate(rate)} (${delta >= 0 ? "+" : "-"}${fmtRate(Math.abs(delta))} dari awal)`;
  els.finalSaldo.textContent = `Saldo penyelamatan: ${saldo < 0 ? "-" : ""}${fmtRate(Math.abs(saldo))}`;
  els.finalRank.textContent = `Pangkat kamu: ${rankFor(score)}`;
  els.gameOver.hidden = false;
}

/* ---------- Update ---------- */
function update(dt) {
  scrollX += dt * 60;
  if (state !== "playing") return;

  const speed = 175 + Math.min(score * 4, 85);       // makin cepat
  const gap = Math.max(150, 188 - score * 2);        // celah makin sempit

  dot.vy += GRAVITY * dt;
  dot.y += dot.vy * dt;

  // Ekor garis chart: simpan titik + arah gerak untuk warna segmen
  trail.push({ x: DOT_X, y: dot.y, up: dot.vy < -40 });
  for (const p of trail) p.x -= speed * dt;
  while (trail.length && trail[0].x < -20) trail.shift();

  // Saldo: -Rp1.000 tiap 1 detik penuh tren melemah (garis turun/merah)
  if (dot.vy > 60) {
    weakTime += dt;
    if (weakTime >= 1) {
      weakTime -= 1;
      saldo -= 1000;
      floaters.push({ x: DOT_X + 18, y: dot.y - 24, text: "-1.000", color: "#d92d20", life: 1 });
    }
  } else {
    weakTime = 0;
  }

  // Pipa dolar
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnTimer = 1.55;
    const margin = 90;
    const gapY = margin + Math.random() * (H - margin * 2 - gap);
    pipes.push({ x: W + 10, gapY, gap, scored: false });
  }
  for (const pipe of pipes) {
    pipe.x -= speed * dt;
    if (!pipe.scored && pipe.x + PIPE_W < DOT_X - DOT_R) {
      pipe.scored = true;
      score += 1;
      saldo += 5000;
      floaters.push({ x: DOT_X + 18, y: dot.y - 24, text: "+5.000", color: "#177245", life: 1 });
      beep(880, 0.12, "sine");
    }
    // Tabrakan lingkaran vs pipa atas/bawah
    const inX = DOT_X + DOT_R > pipe.x && DOT_X - DOT_R < pipe.x + PIPE_W;
    const inGap = dot.y - DOT_R > pipe.gapY && dot.y + DOT_R < pipe.gapY + pipe.gap;
    if (inX && !inGap) {
      gameOver("Nabrak kolom dolar — garis kursnya patah di tengah jalan.");
      return;
    }
  }
  pipes = pipes.filter((p) => p.x > -PIPE_W - 20);

  if (dot.y + DOT_R >= GRID_BOTTOM_Y + 34) {
    dot.y = GRID_BOTTOM_Y + 34 - DOT_R;
    gameOver("Jatuh sampai dasar — dolar tembus Rp18.500 dan garisnya jebol.");
    return;
  }
  if (dot.y - DOT_R <= 8) {
    dot.y = 8 + DOT_R;
    dot.vy = Math.max(dot.vy, 0);
  }

  for (const f of floaters) { f.y -= 42 * dt; f.life -= dt * 0.9; }
  floaters = floaters.filter((f) => f.life > 0);

  updateHud();
}

function updateHud() {
  const rate = rateAtY(dot.y);
  const delta = rate - START_RATE;
  const up = dot.vy <= 60;
  els.score.textContent = score;
  els.kurs.textContent = `1 USD = ${fmtRate(rate)}`;
  els.trend.textContent = up
    ? `▲ Rupiah menguat · -${fmtRate(Math.abs(Math.min(delta, 0)))} dari awal`
    : `▼ Rupiah melemah · +${fmtRate(Math.max(delta, 0))} dari awal`;
  els.trend.className = "pill trend-pill " + (up ? "up" : "down");
  els.saldo.textContent = `Saldo penyelamatan: ${saldo < 0 ? "-" : ""}${fmtRate(Math.abs(saldo))}`;
  els.saldo.classList.toggle("negative", saldo < 0);
}

/* ---------- Gambar ---------- */
function drawPipe(x, y, h, flip) {
  const grad = ctx.createLinearGradient(x, 0, x + PIPE_W, 0);
  grad.addColorStop(0, "#2e9e4f");
  grad.addColorStop(0.45, "#57c977");
  grad.addColorStop(1, "#2e9e4f");
  ctx.fillStyle = grad;
  ctx.strokeStyle = "#17301f";
  ctx.lineWidth = 2;
  ctx.fillRect(x, y, PIPE_W, h);
  ctx.strokeRect(x, y, PIPE_W, h);
  // Bibir pipa
  const lipH = 30;
  const lipY = flip ? y : y + h - lipH;
  ctx.fillRect(x - 5, lipY, PIPE_W + 10, lipH);
  ctx.strokeRect(x - 5, lipY, PIPE_W + 10, lipH);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "bold 26px 'Space Grotesk', sans-serif";
  ctx.textAlign = "center";
  for (let yy = y + 52; yy < y + h - 12; yy += 74) ctx.fillText("$", x + PIPE_W / 2, yy);
  ctx.fillStyle = "#17301f";
  ctx.fillText("$", x + PIPE_W / 2, lipY + 23);
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Gridline kurs
  ctx.font = "500 15px 'Space Grotesk', sans-serif";
  ctx.textAlign = "left";
  for (const rate of [17500, 18000, 18500]) {
    const y = yAtRate(rate);
    ctx.strokeStyle = "#e3ece5";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    ctx.fillStyle = "#5b6f61";
    ctx.fillText(fmt(rate), 10, y - 6);
  }
  // Label tanggal bergeser
  ctx.fillStyle = "#7d8f83";
  const dates = ["22 Nov", "1 Des", "9 Des", "14 Des"];
  dates.forEach((d, i) => {
    const x = ((i * 190 - (scrollX % 760)) + 760) % 760 - 60;
    ctx.fillText(d, x, GRID_BOTTOM_Y + 28);
  });

  // Pipa
  for (const pipe of pipes) {
    drawPipe(pipe.x, -4, pipe.gapY + 4, false);
    drawPipe(pipe.x, pipe.gapY + pipe.gap, H - (pipe.gapY + pipe.gap) + 4, true);
  }

  // Area fill + garis chart per segmen (hijau naik, merah turun)
  if (trail.length > 1) {
    const up = dot.vy <= 60;
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (const p of trail) ctx.lineTo(p.x, p.y);
    ctx.lineTo(DOT_X, GRID_BOTTOM_Y + 34);
    ctx.lineTo(trail[0].x, GRID_BOTTOM_Y + 34);
    ctx.closePath();
    ctx.fillStyle = up ? "rgba(53,181,88,0.13)" : "rgba(217,45,32,0.10)";
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (let i = 1; i < trail.length; i++) {
      ctx.strokeStyle = trail[i].up ? "#35b558" : "#d92d20";
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
  }

  // Titik ujung + label Rp
  const up = dot.vy <= 60;
  ctx.beginPath();
  ctx.arc(DOT_X, dot.y, DOT_R + 7, 0, Math.PI * 2);
  ctx.fillStyle = up ? "rgba(53,181,88,0.25)" : "rgba(217,45,32,0.22)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(DOT_X, dot.y, DOT_R, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = up ? "#35b558" : "#d92d20";
  ctx.stroke();
  ctx.fillStyle = up ? "#177245" : "#d92d20";
  ctx.font = "bold 19px 'Space Grotesk', sans-serif";
  ctx.fillText("Rp", DOT_X + 22, dot.y - 8);

  // Teks melayang +5.000 / -1.000
  ctx.font = "bold 19px 'Space Grotesk', sans-serif";
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(f.life, 0);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function loop(ts) {
  const dt = Math.min((ts - (lastTs || ts)) / 1000, 0.033);
  lastTs = ts;
  update(dt);
  if (state !== "menu") draw();
  requestAnimationFrame(loop);
}

/* ---------- Input ---------- */
function press() {
  if (state === "playing") flap();
}
canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); press(); });
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "ArrowUp") {
    e.preventDefault();
    if (state === "menu" || state === "over") startGame();
    else if (state === "paused") resumeGame();
    else flap();
  }
  if (e.code === "KeyP" || e.code === "Escape") {
    if (state === "playing") pauseGame();
    else if (state === "paused") resumeGame();
  }
});

$("playBtn").addEventListener("click", startGame);
$("retryBtn").addEventListener("click", startGame);
$("pauseBtn").addEventListener("click", pauseGame);
$("resumeBtn").addEventListener("click", resumeGame);
$("pauseMenuBtn").addEventListener("click", showMenu);
$("gameOverMenuBtn").addEventListener("click", showMenu);
els.muteBtn.addEventListener("click", () => {
  muted = !muted;
  localStorage.setItem("smr-muted", muted ? "1" : "0");
  els.muteBtn.textContent = muted ? "🔇" : "🔊";
  els.muteBtn.setAttribute("aria-label", muted ? "Nyalakan suara" : "Matikan suara");
});
if (muted) els.muteBtn.textContent = "🔇";

resetRun();
showMenu();
requestAnimationFrame(loop);
