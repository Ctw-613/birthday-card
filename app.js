(() => {
  "use strict";

  // 1. UTF-8 安全 Base64URL 编解码（支持把用户自己填的贺卡编进纯静态分享链接 #gift=...）
  function encodeGiftPayload(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeGiftPayload(hashStr) {
    try {
      const m = (hashStr || "").match(/gift=([A-Za-z0-9_-]+)/);
      if (!m) return null;
      let b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const parsed = JSON.parse(new TextDecoder().decode(bytes));
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }

  const baseConfig = window.BIRTHDAY_CONFIG || {};
  const urlParams = new URLSearchParams(window.location.search);
  const queryName = urlParams.get("name")?.trim();
  const sharedGift = decodeGiftPayload(window.location.hash);

  // 如果是通过专属分享链接（#gift=...）打开，自动进入纯净收礼模式（隐藏编辑按钮）
  if (sharedGift) {
    document.body.classList.add("recipient-mode");
  }

  const CONFIG = {
    pageTitle: baseConfig.pageTitle || "致特别的你 · 生日快乐",
    recipientName: sharedGift?.n || queryName || baseConfig.recipientName || "特别的你",
    box: {
      badge: baseConfig.box?.badge || "A SPECIAL BIRTHDAY SURPRISE",
      hint: baseConfig.box?.hint || "轻触旋转木马或发条，奏响生日快乐歌"
    },
    heartMessage: {
      english: baseConfig.heartMessage?.english || "Happy Birthday",
      subtitle: baseConfig.heartMessage?.subtitle || "满天白光与淡粉花瓣银河，缓缓为你汇成爱心"
    },
    letter: {
      greeting: sharedGift?.g !== undefined ? sharedGift.g : (baseConfig.letter?.greeting || ""),
      paragraphs: Array.isArray(sharedGift?.p) && sharedGift.p.length
        ? sharedGift.p
        : (baseConfig.letter?.paragraphs || ["生日快乐！愿你岁岁常欢愉，年年皆胜意。"]),
      signature: sharedGift?.s || baseConfig.letter?.signature || "祝你永远明媚快乐的人",
      date: sharedGift?.d || baseConfig.letter?.date || "写于星光与玫瑰之下"
    },
    cake: {
      english: baseConfig.cake?.english || "Happy Birthday",
      title: baseConfig.cake?.title || "生日快乐，愿你永远闪闪发光",
      subtitle: baseConfig.cake?.subtitle || "愿所有的温柔、甜美与浪漫，都如约奔向你 ✨"
    },
    typingSpeedMs: Number(baseConfig.typingSpeedMs) || 44,
    music: {
      mode: baseConfig.music?.mode || "audio",
      audioUrl: baseConfig.music?.audioUrl || "./happy-birthday.wav",
      showLyrics: baseConfig.music?.showLyrics !== false,
      volume: typeof baseConfig.music?.volume === "number" ? baseConfig.music.volume : 0.88
    }
  };

  const $ = (id) => document.getElementById(id);

  function applyConfigToDOM() {
    document.title = `致${CONFIG.recipientName} · 生日快乐`;
    $("boxBadge").textContent = CONFIG.box.badge;
    $("boxRecipient").textContent = CONFIG.recipientName;
    $("boxHint").textContent = `✦ ${CONFIG.box.hint} ✦`;
    $("heartEnglish").textContent = CONFIG.heartMessage.english;
    $("heartRecipient").textContent = `致${CONFIG.recipientName}`;
    $("heartSubtitle").textContent = CONFIG.heartMessage.subtitle;
    $("letterGreeting").textContent = CONFIG.letter.greeting || `致${CONFIG.recipientName}：`;
    $("letterSignature").textContent = CONFIG.letter.signature;
    $("letterDate").textContent = CONFIG.letter.date;
    $("cakeEnglish").textContent = CONFIG.cake.english;
    $("cakeTitle").textContent = CONFIG.cake.title;
    $("cakeSubtitle").textContent = CONFIG.cake.subtitle;
  }

  applyConfigToDOM();

  // =========================================================
  // 2. 《生日快乐》双模式歌曲播放器（发条和木马一转动就立即播放！）
  // =========================================================
  const lyricsBar = $("lyricsBar");
  const lyricsText = $("lyricsText");
  const btnMusic = $("btnMusic");
  const musicLabel = $("musicLabel");

  const NOTE = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00,
    A4: 440.00, Bb4: 466.16, C5: 523.25
  };

  class BirthdaySongPlayer {
    constructor(musicConfig) {
      this.cfg = musicConfig;
      this.ctx = null;
      this.masterGain = null;
      this.audioEl = null;
      this.isPlaying = false;
      this.timer = null;
      this.stepIndex = 0;
      this.beatMs = 440;

      const name = CONFIG.recipientName;
      this.score = [
        { m: NOTE.C4, b: 0.75, l: "祝你生日快乐 · Happy Birthday to You" },
        { m: NOTE.C4, b: 0.25 },
        { m: NOTE.D4, b: 1 },
        { m: NOTE.C4, b: 1 },
        { m: NOTE.F4, b: 1 },
        { m: NOTE.E4, b: 2 },
        { m: NOTE.C4, b: 0.75, l: "祝你生日快乐 · Happy Birthday to You" },
        { m: NOTE.C4, b: 0.25 },
        { m: NOTE.D4, b: 1 },
        { m: NOTE.C4, b: 1 },
        { m: NOTE.G4, b: 1 },
        { m: NOTE.F4, b: 2 },
        { m: NOTE.C4, b: 0.75, l: `祝${name}生日快乐 · Happy Birthday Dear ${name}` },
        { m: NOTE.C4, b: 0.25 },
        { m: NOTE.C5, b: 1 },
        { m: NOTE.A4, b: 1 },
        { m: NOTE.F4, b: 1 },
        { m: NOTE.E4, b: 1 },
        { m: NOTE.D4, b: 1.8 },
        { m: NOTE.Bb4, b: 0.75, l: "祝你生日快乐 · 愿你永远被世界温柔以待 ✨" },
        { m: NOTE.Bb4, b: 0.25 },
        { m: NOTE.A4, b: 1 },
        { m: NOTE.F4, b: 1 },
        { m: NOTE.G4, b: 1 },
        { m: NOTE.F4, b: 2.6 },
        { m: 0, b: 1.4, l: "♪ 粉色花瓣银河为你奏响生日快乐歌 ♪" }
      ];
    }

    useExternalAudio() {
      return this.cfg.mode === "audio" && Boolean(this.cfg.audioUrl);
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = Math.max(0.15, Math.min(1, this.cfg.volume)) * 0.55;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    }

    playBellTone(freq, tailSec = 1.0, peak = 0.35) {
      if (!this.ctx || !freq) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const harmonic = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const hGain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      harmonic.type = "triangle";
      harmonic.frequency.setValueAtTime(freq * 2, now);
      hGain.gain.value = 0.24;

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0008, now + tailSec);

      osc.connect(env);
      harmonic.connect(hGain);
      hGain.connect(env);
      env.connect(this.masterGain);

      osc.start(now);
      harmonic.start(now);
      osc.stop(now + tailSec + 0.05);
      harmonic.stop(now + tailSec + 0.05);
    }

    scheduleNext() {
      if (!this.isPlaying) return;
      const step = this.score[this.stepIndex];
      const ms = step.b * this.beatMs;
      if (step.l && this.cfg.showLyrics) {
        lyricsText.textContent = step.l;
        lyricsBar.classList.remove("hidden");
      }
      if (step.m) this.playBellTone(step.m, Math.max(ms / 1000 * 1.35, 0.85), 0.38);
      this.stepIndex = (this.stepIndex + 1) % this.score.length;
      this.timer = setTimeout(() => this.scheduleNext(), ms);
    }

    startBuiltin() {
      if (!this.ensureContext()) return;
      this.isPlaying = true;
      updateMusicButton(true);
      this.scheduleNext();
    }

    start() {
      if (this.isPlaying) return;
      if (this.useExternalAudio()) {
        if (!this.audioEl) {
          this.audioEl = $("bgmAudio") || new Audio();
          if (this.cfg.audioUrl && !this.audioEl.getAttribute("src")?.endsWith(this.cfg.audioUrl.replace(/^\.\//, ""))) {
            this.audioEl.src = this.cfg.audioUrl;
          }
          this.audioEl.loop = true;
          this.audioEl.volume = Math.max(0, Math.min(1, this.cfg.volume));
          this.audioEl.addEventListener("timeupdate", () => {
            if (!this.isPlaying || !this.cfg.showLyrics) return;
            const t = this.audioEl.currentTime;
            const name = CONFIG.recipientName;
            let line = "♪ 粉色花瓣银河为你奏响生日快乐歌 ♪";
            if (t < 3.0) line = "祝你生日快乐 · Happy Birthday to You";
            else if (t < 6.0) line = "祝你生日快乐 · Happy Birthday to You";
            else if (t < 9.5) line = `祝${name}生日快乐 · Happy Birthday Dear ${name}`;
            else if (t < 13.0) line = "祝你生日快乐 · 愿你永远被世界温柔以待 ✨";
            lyricsText.textContent = line;
            lyricsBar.classList.remove("hidden");
          });
          this.audioEl.addEventListener("error", () => {
            this.audioEl = null;
            this.cfg.mode = "builtin";
            if (this.isPlaying) {
              this.isPlaying = false;
              this.startBuiltin();
            }
          });
        }
        this.isPlaying = true;
        updateMusicButton(true);
        if (this.cfg.showLyrics) {
          lyricsText.textContent = "祝你生日快乐 · Happy Birthday to You";
          lyricsBar.classList.remove("hidden");
        }
        const p = this.audioEl.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            this.isPlaying = false;
            this.startBuiltin();
          });
        }
        return;
      }
      this.startBuiltin();
    }

    stop() {
      this.isPlaying = false;
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      if (this.audioEl) this.audioEl.pause();
      lyricsBar.classList.add("hidden");
      updateMusicButton(false);
    }

    toggle() {
      if (this.isPlaying) this.stop();
      else this.start();
    }
  }

  const musicBox = new BirthdaySongPlayer(CONFIG.music);

  function updateMusicButton(playing) {
    btnMusic.classList.toggle("playing", playing);
    btnMusic.setAttribute("aria-pressed", String(playing));
    musicLabel.textContent = playing ? "生日歌播放中" : "生日快乐歌";
  }

  btnMusic.addEventListener("click", (e) => {
    e.stopPropagation();
    musicBox.toggle();
  });

  // =========================================================
  // 3. 3D 旋转木马实时驱动器（5 匹手绘木马绕立柱 3D 环绕起伏）
  // =========================================================
  const horsesStage = $("carouselHorsesStage");
  const HORSE_COUNT = 5;
  const horseUnits = [];
  let carouselTheta = 0.25;
  let carouselTargetSpeed = 0.00032;
  let carouselCurrentSpeed = 0.00032;

  for (let i = 0; i < HORSE_COUNT; i++) {
    const unit = document.createElement("div");
    unit.className = "carousel-horse-unit";
    const pole = document.createElement("span");
    pole.className = "horse-pole";
    const img = document.createElement("img");
    img.className = "horse-sprite";
    img.src = i % 2 === 0 ? "assets/horse-1.png" : "assets/horse-2.png";
    img.alt = "";
    img.draggable = false;
    unit.appendChild(pole);
    unit.appendChild(img);
    horsesStage.appendChild(unit);
    horseUnits.push({
      el: unit,
      offsetAngle: (Math.PI * 2 * i) / HORSE_COUNT,
      bobPhase: i * 1.4
    });
  }

  function updateCarouselHorses(dt) {
    carouselCurrentSpeed += (carouselTargetSpeed - carouselCurrentSpeed) * 0.06;
    carouselTheta += carouselCurrentSpeed * dt;
    const rx = 74;
    const ry = 17;

    for (let i = 0; i < horseUnits.length; i++) {
      const h = horseUnits[i];
      const theta = carouselTheta + h.offsetAngle;
      const x = -Math.cos(theta) * rx;
      const depth = Math.sin(theta);
      const y = depth * ry + Math.sin(theta * 2 + h.bobPhase) * 8;
      const scale = 0.78 + (depth + 1) * 0.13;
      const facing = depth >= 0 ? 1 : -1;

      h.el.style.zIndex = depth >= 0 ? "6" : "3";
      h.el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(scale * facing).toFixed(3)}, ${scale.toFixed(3)})`;
      h.el.style.filter = depth < 0 ? "brightness(0.86)" : "brightness(1.02)";
    }
  }

  // =========================================================
  // 4. 离屏预渲染：柔和淡樱花粉玫瑰花瓣精灵 + 银河璀璨纯白四角星芒精灵
  // =========================================================
  const SOFT_PINK_PETAL_PALETTES = [
    { c0: "#ffffff", c1: "#ffe0ef", c2: "#ffb4d6", glow: "rgba(255, 198, 226, 0.85)" },
    { c0: "#ffffff", c1: "#ffe7f3", c2: "#ffc3e0", glow: "rgba(255, 210, 232, 0.88)" },
    { c0: "#fffafc", c1: "#ffd4e8", c2: "#ffa8d0", glow: "rgba(255, 186, 218, 0.84)" },
    { c0: "#ffffff", c1: "#ffedf6", c2: "#ffcee6", glow: "rgba(255, 224, 240, 0.90)" },
    { c0: "#fffcf9", c1: "#ffe2ec", c2: "#ffbdd9", glow: "rgba(255, 206, 224, 0.85)" },
    { c0: "#ffffff", c1: "#f9e3fc", c2: "#f8bee2", glow: "rgba(248, 206, 244, 0.85)" }
  ];

  const petalSprites = SOFT_PINK_PETAL_PALETTES.map((pal) => {
    const off = document.createElement("canvas");
    off.width = 72;
    off.height = 72;
    const octx = off.getContext("2d");
    const r = 20;

    octx.save();
    octx.translate(36, 36);
    octx.shadowBlur = 13;
    octx.shadowColor = pal.glow;

    const grad = octx.createRadialGradient(-4, -5, 2, 0, 0, r * 1.15);
    grad.addColorStop(0, pal.c0);
    grad.addColorStop(0.5, pal.c1);
    grad.addColorStop(1, pal.c2);

    octx.fillStyle = grad;
    octx.beginPath();
    octx.moveTo(0, r * 0.92);
    octx.bezierCurveTo(-r * 1.02, r * 0.38, -r * 0.96, -r * 0.78, -r * 0.18, -r * 0.88);
    octx.quadraticCurveTo(0, -r * 0.56, r * 0.18, -r * 0.88);
    octx.bezierCurveTo(r * 0.96, -r * 0.78, r * 1.02, r * 0.38, 0, r * 0.92);
    octx.closePath();
    octx.fill();

    octx.shadowBlur = 0;
    octx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    octx.lineWidth = 1.2;
    octx.beginPath();
    octx.moveTo(0, r * 0.52);
    octx.quadraticCurveTo(-2, 0, 0, -r * 0.44);
    octx.stroke();
    octx.restore();
    return off;
  });

  // 离屏预渲染：纯白银河四角星芒（✦）+ 柔和白光晕，让星河充满洁白亮光！
  const whiteFlareSprite = (() => {
    const off = document.createElement("canvas");
    off.width = 64;
    off.height = 64;
    const octx = off.getContext("2d");
    octx.save();
    octx.translate(32, 32);

    // 柔美纯白星辉光晕
    const halo = octx.createRadialGradient(0, 0, 0, 0, 0, 28);
    halo.addColorStop(0, "rgba(255, 255, 255, 1)");
    halo.addColorStop(0.22, "rgba(255, 252, 255, 0.85)");
    halo.addColorStop(0.52, "rgba(255, 224, 242, 0.32)");
    halo.addColorStop(1, "rgba(255, 255, 255, 0)");
    octx.fillStyle = halo;
    octx.beginPath();
    octx.arc(0, 0, 28, 0, Math.PI * 2);
    octx.fill();

    // 尖锐纯净的白色四角星芒
    octx.fillStyle = "#ffffff";
    octx.beginPath();
    octx.moveTo(0, -22);
    octx.quadraticCurveTo(2, -2, 22, 0);
    octx.quadraticCurveTo(2, 2, 0, 22);
    octx.quadraticCurveTo(-2, 2, -22, 0);
    octx.quadraticCurveTo(-2, -2, 0, -22);
    octx.closePath();
    octx.fill();
    octx.restore();
    return off;
  })();

  // =========================================================
  // 5. 全屏星光、粉色烟雾、白色亮光+淡粉花瓣 3D 斜向银河缓缓汇心、飘升气球（完全无烟花）
  // =========================================================
  const canvas = $("skyCanvas");
  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const stars = [];
  const ambientBokeh = [];
  const ambientPetals = [];
  const shootingStars = [];
  const sparkles = [];
  const floatingBalloons = [];
  const pinkSmokePuffs = [];
  let cakeFinaleActive = false;

  // 淡粉花瓣 + 大量白色银河亮光系统
  const galaxyElements = [];
  let galaxyPhase = "idle"; // "idle" | "swirl" | "gather" | "scatter"
  let galaxyPhaseStart = 0;
  const SWIRL_DURATION_MS = 3200; // 3D 斜向纵深绕圈旋转 1.6 圈
  const SWIRL_TURNS = 1.6;
  const GATHER_TOTAL_MS = 3900;   // 缓缓、分批逐渐汇集成完整爱心的诗意时长！

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initStars();
    initAmbientBokeh();
    initAmbientPetals();
    if (galaxyPhase === "gather") recalcHeartTargets();
  }

  function initAmbientBokeh() {
    ambientBokeh.length = 0;
    const count = width < 640 ? 18 : 30;
    const tones = [
      [255, 240, 198],
      [255, 212, 232],
      [255, 255, 255],
      [255, 224, 186]
    ];
    for (let i = 0; i < count; i++) {
      ambientBokeh.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 14 + Math.random() * 42,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -(0.14 + Math.random() * 0.32),
        phase: Math.random() * Math.PI * 2,
        speed: 0.0018 + Math.random() * 0.0022,
        rgb: tones[Math.floor(Math.random() * tones.length)]
      });
    }
  }

  function initStars() {
    stars.length = 0;
    const count = Math.min(240, Math.floor((width * height) / 5200));
    const hues = ["#ffffff", "#ffffff", "#fff8fc", "#fff5e8", "#f4ecff"];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.8 + 0.4,
        alpha: Math.random() * 0.72 + 0.24,
        speed: Math.random() * 0.018 + 0.005,
        phase: Math.random() * Math.PI * 2,
        color: hues[Math.floor(Math.random() * hues.length)]
      });
    }
  }

  function createAmbientPetal(startY = -28) {
    return {
      x: Math.random() * width,
      y: startY,
      size: 13 + Math.random() * 11,
      vx: -0.3 + Math.random() * 0.8,
      vy: 0.45 + Math.random() * 0.7,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.03,
      flip: Math.random() * Math.PI * 2,
      flipSpeed: 0.022 + Math.random() * 0.03,
      swayPhase: Math.random() * Math.PI * 2,
      alpha: 0.42 + Math.random() * 0.36,
      spriteIdx: Math.floor(Math.random() * petalSprites.length)
    };
  }

  function initAmbientPetals() {
    ambientPetals.length = 0;
    const count = Math.min(26, Math.max(14, Math.floor(width / 54)));
    for (let i = 0; i < count; i++) {
      ambientPetals.push(createAmbientPetal(Math.random() * height));
    }
  }

  function drawPetalSprite(x, y, size, angle, scaleY, spriteIdx, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(1, Math.max(0.32, Math.abs(scaleY)));
    ctx.globalAlpha = alpha;
    const drawSize = size * 1.9;
    ctx.drawImage(petalSprites[spriteIdx], -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    ctx.restore();
  }

  function drawWhiteFlare(x, y, size, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const d = size * 5.2;
    ctx.drawImage(whiteFlareSprite, x - d * 0.5, y - d * 0.5, d, d);
    ctx.restore();
  }

  // 柔和粉色仙气烟雾云团
  function spawnPinkSmokeCloud(cx, cy) {
    pinkSmokePuffs.length = 0;
    const smokeTones = [
      [255, 206, 232],
      [255, 224, 240],
      [255, 186, 220],
      [246, 212, 252],
      [255, 240, 246]
    ];
    for (let i = 0; i < 66; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * 96;
      const speed = 0.45 + Math.random() * 1.9;
      const rgb = smokeTones[Math.floor(Math.random() * smokeTones.length)];
      pinkSmokePuffs.push({
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * (dist * 0.9),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.3,
        r: 30 + Math.random() * 58,
        grow: 0.8 + Math.random() * 0.95,
        alpha: 0,
        peakAlpha: 0.4 + Math.random() * 0.32,
        life: 0,
        maxLife: 112 + Math.random() * 52,
        rgb,
        swirlDir: 1
      });
    }
  }

  function heartPoint(t, scale, cx, cy) {
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    return { x: cx + x * scale, y: cy + y * scale };
  }

  function getHeartGeometry() {
    const minDim = Math.min(width, height);
    return {
      cx: width * 0.5,
      cy: height * 0.47,
      baseScale: Math.max(9.5, Math.min(18.5, minDim / 37))
    };
  }

  function recalcHeartTargets() {
    const { cx, cy, baseScale } = getHeartGeometry();
    galaxyElements.forEach((p) => {
      const pt = heartPoint(p.heartT, baseScale * p.ringFactor, cx, cy);
      p.tx = pt.x + p.jitterX;
      p.ty = pt.y + p.jitterY;
    });
  }

  // 440 淡粉樱花瓣 + 340 纯白银河亮光（含 75 颗璀璨四角白星芒 ✦）
  function startCircularPetalGalaxy(originX, originY) {
    galaxyElements.length = 0;
    const petalCount = width < 640 ? 290 : 440;
    const whiteStarCount = width < 640 ? 210 : 340;
    const total = petalCount + whiteStarCount;
    const minDim = Math.min(width, height);
    const { cx, cy, baseScale } = getHeartGeometry();

    const ringCoreR = minDim * 0.36;
    const ringSpread = minDim * 0.14;

    for (let i = 0; i < total; i++) {
      const isPetal = i < petalCount;
      const isFlare = !isPetal && (i - petalCount) < Math.floor(whiteStarCount * 0.24);

      const groupTotal = isPetal ? petalCount : whiteStarCount;
      const groupIdx = isPetal ? i : (i - petalCount);
      const baseAngle = (Math.PI * 2 * groupIdx) / groupTotal + (Math.random() - 0.5) * 0.16;

      const gauss = ((Math.random() + Math.random() + Math.random()) / 3 - 0.5) * 2;
      const orbitRadius = Math.max(minDim * 0.16, Math.min(minDim * 0.50, ringCoreR + gauss * ringSpread));
      const ribbonHeight = ((Math.random() + Math.random()) - 1) * (minDim * 0.072);

      // 爱心目标坐标分布（淡粉花瓣铺满轮廓与丰盈内层，白色亮光点缀星河心缘与柔辉）
      const layerRoll = Math.random();
      let ringFactor;
      if (layerRoll < 0.56) ringFactor = 0.94 + Math.random() * 0.13;
      else if (layerRoll < 0.86) ringFactor = 0.72 + Math.random() * 0.22;
      else ringFactor = 0.48 + Math.random() * 0.24;

      const heartT = Math.random() * Math.PI * 2;
      const jitterX = (Math.random() - 0.5) * 14;
      const jitterY = (Math.random() - 0.5) * 14;
      const target = heartPoint(heartT, baseScale * ringFactor, cx, cy);

      const angularRatio = 0.93 + (1 - orbitRadius / (minDim * 0.50)) * 0.18;

      // 错落有致的缓聚延迟（0 ~ 1650ms）与舒缓飞行时间（1900 ~ 2300ms），实现花瓣与白光“波浪式逐渐汇集成心形”！
      const gatherDelay = Math.random() * 1650;
      const gatherSpan = 1850 + Math.random() * 450;
      const arcBend = (Math.random() - 0.5) * (minDim * 0.22);

      galaxyElements.push({
        isPetal,
        isFlare,
        x: originX + (Math.random() - 0.5) * 100,
        y: originY + (Math.random() - 0.5) * 100,
        startX: originX + (Math.random() - 0.5) * 90,
        startY: originY + (Math.random() - 0.5) * 90,
        vx: 0,
        vy: 0,
        // 3D 斜向纵深环绕参数
        baseAngle,
        orbitRadius,
        ribbonHeight,
        angularRatio,
        curTheta: baseAngle,
        z3d: 0,
        persp: 1,
        // 渐进缓聚爱心参数
        gatherDelay,
        gatherSpan,
        arcBend,
        departed: false,
        departX: 0,
        departY: 0,
        departZ: 0,
        departPersp: 1,
        tx: target.x + jitterX,
        ty: target.y + jitterY,
        heartT,
        ringFactor,
        jitterX,
        jitterY,
        // 柔美淡粉花瓣 & 纯白银河亮光外观
        size: isPetal
          ? (11.5 + Math.random() * 11.5)
          : (isFlare ? (3.2 + Math.random() * 3.0) : (1.5 + Math.random() * 2.7)),
        angle: Math.random() * Math.PI * 2,
        targetAngle: heartT + Math.PI * 0.5 + (Math.random() - 0.5) * 0.5,
        spin: (Math.random() - 0.5) * 0.07,
        flip: Math.random() * Math.PI * 2,
        flipSpeed: 0.04 + Math.random() * 0.04,
        alpha: 0,
        maxAlpha: isPetal ? (0.76 + Math.random() * 0.22) : (0.86 + Math.random() * 0.14),
        spriteIdx: Math.floor(Math.random() * petalSprites.length),
        starColor: Math.random() < 0.78 ? "#ffffff" : "#fff2f9",
        trail: []
      });
    }

    galaxyPhase = "swirl";
    galaxyPhaseStart = performance.now();
  }

  function startGradualHeartGather() {
    galaxyPhase = "gather";
    galaxyPhaseStart = performance.now();
    recalcHeartTargets();
    galaxyElements.forEach((p) => {
      p.departed = false;
    });
  }

  function scatterGalaxyHeart() {
    const { cx, cy } = getHeartGeometry();
    galaxyPhase = "scatter";
    galaxyPhaseStart = performance.now();
    galaxyElements.forEach((p) => {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = 2.6 + Math.random() * 5.0;
      p.vx = (dx / dist) * speed + (Math.random() - 0.5) * 2.0;
      p.vy = (dy / dist) * speed - 1.0 + (Math.random() - 0.5) * 2.0;
      p.trail.length = 0;
    });
  }

  function spawnShootingStar() {
    const startX = Math.random() * width * 0.8 + width * 0.1;
    const startY = Math.random() * height * 0.32;
    const angle = Math.PI * (0.16 + Math.random() * 0.14);
    const speed = 7 + Math.random() * 5;
    shootingStars.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1
    });
  }

  function spawnSparkleTrail(x, y, count = 2) {
    const colors = cakeFinaleActive
      ? ["#ffffff", "#ffb4d6", "#f7ce88", "#ffd8eb"]
      : ["#ffffff", "#ffe0ef", "#fff4d6", "#ffd0e8"];
    for (let i = 0; i < count; i++) {
      sparkles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 0.9,
        vy: -0.2 - Math.random() * 0.8,
        size: 1.4 + Math.random() * 2.2,
        alpha: 0.95,
        decay: 0.022 + Math.random() * 0.02,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  // 蛋糕终章柔和马卡龙心形气球与圆气球（适配图二淡粉暖奶油背景）
  const BALLOON_THEMES = [
    ["#ffffff", "#ffbfd9", "#e88ab2"],
    ["#fff8fb", "#ffcce2", "#eb96bc"],
    ["#fffbf2", "#fde0ab", "#e2af6c"],
    ["#faf4ff", "#dfc8ff", "#b292e6"],
    ["#fff7f2", "#ffd2bb", "#e69f7d"]
  ];

  function createFloatingBalloon(startY = height + 70) {
    const onLeft = Math.random() > 0.5;
    const x = onLeft
      ? width * (0.04 + Math.random() * 0.24)
      : width * (0.72 + Math.random() * 0.24);
    const theme = BALLOON_THEMES[Math.floor(Math.random() * BALLOON_THEMES.length)];
    const isHeart = Math.random() < 0.62;
    return {
      x,
      y: startY,
      rx: 15 + Math.random() * 12,
      ry: 19 + Math.random() * 14,
      vy: -(0.42 + Math.random() * 0.5),
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 0.34 + Math.random() * 0.42,
      tilt: (Math.random() - 0.5) * 0.22,
      alpha: 0.62 + Math.random() * 0.28,
      isHeart,
      theme
    };
  }

  function initCakeFinaleDecor() {
    floatingBalloons.length = 0;
    const bCount = width < 640 ? 8 : 14;
    for (let i = 0; i < bCount; i++) {
      floatingBalloons.push(createFloatingBalloon(height * (0.16 + Math.random() * 0.95)));
    }
  }

  function drawFloatingBalloon(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.tilt + Math.sin(b.swayPhase) * 0.06);
    ctx.globalAlpha = b.alpha;

    const bottomY = b.isHeart ? b.ry * 0.98 : b.ry;
    ctx.strokeStyle = "rgba(196, 148, 126, 0.52)";
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(0, bottomY + 3);
    ctx.quadraticCurveTo(Math.sin(b.swayPhase) * 9, bottomY + 22, -Math.sin(b.swayPhase) * 6, bottomY + 44);
    ctx.stroke();

    const grad = ctx.createRadialGradient(-b.rx * 0.34, -b.ry * 0.3, b.rx * 0.1, 0, 0, b.ry * 1.25);
    grad.addColorStop(0, b.theme[0]);
    grad.addColorStop(0.55, b.theme[1]);
    grad.addColorStop(1, b.theme[2]);
    ctx.fillStyle = grad;

    if (b.isHeart) {
      const s = b.rx * 1.12;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.92);
      ctx.bezierCurveTo(-s * 1.32, s * 0.28, -s * 1.32, -s * 0.72, -s * 0.52, -s * 0.88);
      ctx.bezierCurveTo(-s * 0.14, -s * 0.95, 0, -s * 0.62, 0, -s * 0.44);
      ctx.bezierCurveTo(0, -s * 0.62, s * 0.14, -s * 0.95, s * 0.52, -s * 0.88);
      ctx.bezierCurveTo(s * 1.32, -s * 0.72, s * 1.32, s * 0.28, 0, s * 0.92);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.ellipse(-s * 0.48, -s * 0.42, s * 0.24, s * 0.14, -0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = b.theme[2];
      ctx.beginPath();
      ctx.moveTo(-3.2, s * 0.98);
      ctx.lineTo(3.2, s * 0.98);
      ctx.lineTo(0, s * 0.9);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, b.rx, b.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
      ctx.beginPath();
      ctx.ellipse(-b.rx * 0.32, -b.ry * 0.3, b.rx * 0.22, b.ry * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = b.theme[2];
      ctx.beginPath();
      ctx.moveTo(-3.2, b.ry + 3);
      ctx.lineTo(3.2, b.ry + 3);
      ctx.lineTo(0, b.ry - 1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function easeInOutSine(t) {
    return -(Math.cos(Math.PI * t) - 1) / 2;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  let lastFrameTime = performance.now();

  function animate(time) {
    const dt = Math.min(48, time - lastFrameTime);
    lastFrameTime = time;

    if (scenes.box.classList.contains("active")) {
      updateCarouselHorses(dt);
    }

    ctx.clearRect(0, 0, width, height);

    // 1. 温暖浪漫生日霞光氛围：柔焦香槟粉金光斑（Bokeh）+ 璀璨细星 + 流星
    if (!cakeFinaleActive) {
      for (let i = 0; i < ambientBokeh.length; i++) {
        const o = ambientBokeh[i];
        o.x += o.vx;
        o.y += o.vy;
        if (o.y < -o.r * 2) {
          o.y = height + o.r;
          o.x = Math.random() * width;
        }
        const pulse = 0.08 + 0.12 * (0.5 + 0.5 * Math.sin(time * o.speed + o.phase));
        const [r, g, b] = o.rgb;
        const grad = ctx.createRadialGradient(o.x, o.y, 2, o.x, o.y, o.r);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${pulse})`);
        grad.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, ${pulse * 0.42})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.globalAlpha = 1;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = 0.5 + 0.5 * Math.sin(time * s.speed * 0.12 + s.phase);
        ctx.globalAlpha = s.alpha * (0.45 + 0.55 * twinkle);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (Math.random() < 0.009 && shootingStars.length < 2) {
        spawnShootingStar();
      }
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const st = shootingStars[i];
        st.x += st.vx;
        st.y += st.vy;
        st.life -= 0.018;
        if (st.life <= 0) {
          shootingStars.splice(i, 1);
          continue;
        }
        const grad = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 8, st.y - st.vy * 8);
        grad.addColorStop(0, `rgba(255, 255, 255, ${st.life})`);
        grad.addColorStop(1, "rgba(255, 224, 240, 0)");
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - st.vx * 8, st.y - st.vy * 8);
        ctx.stroke();
      }
    }

    // 2. 蛋糕终章专属：温柔飘升的立体心形气球、马卡龙气球与欢快淡粉花瓣（首屏不再飘落冷清碎瓣！）
    if (cakeFinaleActive) {
      for (let i = 0; i < ambientPetals.length; i++) {
        const p = ambientPetals[i];
        p.swayPhase += 0.018;
        p.flip += p.flipSpeed;
        p.x += p.vx + Math.sin(p.swayPhase) * 0.4;
        p.y += p.vy;
        p.angle += p.spin;
        if (p.y > height + 32 || p.x < -36 || p.x > width + 36) {
          ambientPetals[i] = createAmbientPetal(-24);
          continue;
        }
        drawPetalSprite(p.x, p.y, p.size * 0.55, p.angle, Math.cos(p.flip), p.spriteIdx, p.alpha * 0.85);
      }

      for (let i = 0; i < floatingBalloons.length; i++) {
        const b = floatingBalloons[i];
        b.swayPhase += 0.022;
        b.x += Math.sin(b.swayPhase) * b.swayAmp;
        b.y += b.vy;
        if (b.y < -b.ry - 60) {
          floatingBalloons[i] = createFloatingBalloon(height + 65 + Math.random() * 40);
          continue;
        }
        drawFloatingBalloon(b);
      }
    }

    // 4. 柔和粉色仙气烟雾（消融旋转木马）
    for (let i = pinkSmokePuffs.length - 1; i >= 0; i--) {
      const puff = pinkSmokePuffs[i];
      puff.life++;
      const progress = puff.life / puff.maxLife;
      if (progress >= 1) {
        pinkSmokePuffs.splice(i, 1);
        continue;
      }
      const swirlAngle = 0.022 * puff.swirlDir;
      const cos = Math.cos(swirlAngle);
      const sin = Math.sin(swirlAngle);
      const nvx = puff.vx * cos - puff.vy * sin;
      const nvy = puff.vx * sin + puff.vy * cos;
      puff.vx = nvx * 0.988;
      puff.vy = nvy * 0.988;
      puff.x += puff.vx;
      puff.y += puff.vy;
      puff.r += puff.grow;

      if (progress < 0.24) {
        puff.alpha = puff.peakAlpha * (progress / 0.24);
      } else {
        puff.alpha = puff.peakAlpha * Math.pow(1 - (progress - 0.24) / 0.76, 1.35);
      }

      const [r, g, b] = puff.rgb;
      const grad = ctx.createRadialGradient(puff.x, puff.y, puff.r * 0.08, puff.x, puff.y, puff.r);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${puff.alpha})`);
      grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${puff.alpha * 0.5})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. 白色亮光 + 淡粉花瓣 3D 斜向纵深银河 → 分批、缓缓、诗意地逐渐汇集成爱心！
    if (galaxyElements.length > 0) {
      const { cx, cy } = getHeartGeometry();
      const minDim = Math.min(width, height);
      const tiltX = 0.42;
      const tiltZ = -0.44;
      const cosX = Math.cos(tiltX);
      const sinX = Math.sin(tiltX);
      const cosZ = Math.cos(tiltZ);
      const sinZ = Math.sin(tiltZ);
      const focal = Math.max(540, minDim * 0.96);

      const project3D = (theta, r, ribbonH) => {
        const x0 = Math.cos(theta) * r;
        const y0 = ribbonH;
        const z0 = Math.sin(theta) * r;
        const y1 = y0 * cosX - z0 * sinX;
        const z1 = y0 * sinX + z0 * cosX;
        const x2 = x0 * cosZ - y1 * sinZ;
        const y2 = x0 * sinZ + y1 * cosZ;
        const persp = focal / Math.max(170, focal - z1);
        return { sx: cx + x2 * persp, sy: cy + y2 * persp, z1, persp, x2, y2 };
      };

      const rawSwirlT = galaxyPhase === "swirl"
        ? Math.min(1, (time - galaxyPhaseStart) / SWIRL_DURATION_MS)
        : 1;
      const easedSwirl = easeInOutSine(rawSwirlT);
      const totalOrbitRad = easedSwirl * Math.PI * 2 * SWIRL_TURNS;
      const radialExpand = rawSwirlT < 0.22 ? 0.24 + 0.76 * (rawSwirlT / 0.22) : 1;

      const gatherElapsed = galaxyPhase === "gather" ? (time - galaxyPhaseStart) : 0;
      const gatherNorm = Math.min(1, gatherElapsed / GATHER_TOTAL_MS);
      const beat = galaxyPhase === "gather" && gatherNorm > 0.78
        ? 1 + 0.036 * Math.sin((gatherElapsed - GATHER_TOTAL_MS * 0.78) * 0.0045)
        : 1;

      // 更新粒子状态
      for (let i = galaxyElements.length - 1; i >= 0; i--) {
        const p = galaxyElements[i];
        p.flip += p.flipSpeed;

        if (galaxyPhase === "swirl") {
          p.alpha = Math.min(p.maxAlpha, p.alpha + 0.075);
          p.curTheta = p.baseAngle + totalOrbitRad * p.angularRatio;
          const proj = project3D(p.curTheta, p.orbitRadius * radialExpand, p.ribbonHeight * radialExpand);
          const blend = Math.min(1, rawSwirlT * 3.4);
          p.x = p.startX + (proj.sx - p.startX) * blend;
          p.y = p.startY + (proj.sy - p.startY) * blend;
          p.z3d = proj.z1 * blend;
          p.persp = 1 + (proj.persp - 1) * blend;
          p.angle = Math.atan2(proj.y2, proj.x2) + Math.PI * 0.5;

          if (!p.isPetal) {
            p.trail.push({ x: p.x, y: p.y });
            if (p.trail.length > 7) p.trail.shift();
          }
        } else if (galaxyPhase === "gather") {
          p.alpha = Math.min(p.maxAlpha, p.alpha + 0.05);
          if (gatherElapsed < p.gatherDelay) {
            // 尚未轮到脱离银河的花瓣与星光，继续沿着 3D 斜向银河舒缓滑行，完全无缝不卡顿！
            p.curTheta += 0.0014 * dt * p.angularRatio;
            const proj = project3D(p.curTheta, p.orbitRadius, p.ribbonHeight);
            p.x = proj.sx;
            p.y = proj.sy;
            p.z3d = proj.z1;
            p.persp = proj.persp;
            p.angle = Math.atan2(proj.y2, proj.x2) + Math.PI * 0.5;
            if (!p.isPetal) {
              p.trail.push({ x: p.x, y: p.y });
              if (p.trail.length > 6) p.trail.shift();
            }
          } else {
            // 记录剥离银河时的瞬时起点，随后沿着优美的二次贝塞尔曲线缓缓飘落汇入爱心！
            if (!p.departed) {
              p.departed = true;
              p.departX = p.x;
              p.departY = p.y;
              p.departZ = p.z3d;
              p.departPersp = p.persp;
            }
            const localT = Math.min(1, (gatherElapsed - p.gatherDelay) / p.gatherSpan);
            const u = easeInOutCubic(localT);
            const goalX = cx + (p.tx - cx) * beat;
            const goalY = cy + (p.ty - cy) * beat;

            // 中间控制点带一丝轻柔弧度，让汇聚路径如星光绸带般飘逸
            const midX = (p.departX + goalX) * 0.5 - (goalY - p.departY) * 0.16 + p.arcBend * 0.3;
            const midY = (p.departY + goalY) * 0.5 + (goalX - p.departX) * 0.16;

            const inv = 1 - u;
            p.x = inv * inv * p.departX + 2 * inv * u * midX + u * u * goalX;
            p.y = inv * inv * p.departY + 2 * inv * u * midY + u * u * goalY;
            p.z3d = p.departZ * inv;
            p.persp = p.departPersp * inv + 1 * u;
            p.angle = p.angle + (p.targetAngle - p.angle) * 0.06;

            if (p.trail.length > 0 && u > 0.75) p.trail.shift();
            else if (!p.isPetal && u <= 0.75) {
              p.trail.push({ x: p.x, y: p.y });
              if (p.trail.length > 5) p.trail.shift();
            }
          }
        } else if (galaxyPhase === "scatter") {
          p.vx *= 0.985;
          p.vy += 0.044;
          p.x += p.vx;
          p.y += p.vy;
          p.angle += p.spin;
          p.alpha -= 0.015;
          if (p.alpha <= 0) {
            galaxyElements.splice(i, 1);
          }
        }
      }

      const drawGalaxyItem = (p, idx) => {
        const depthNorm = Math.max(0, Math.min(1, (p.z3d / (minDim * 0.45) + 1) * 0.5));
        const depthFactor = galaxyPhase === "swirl" || (galaxyPhase === "gather" && !p.departed)
          ? (0.45 + 0.55 * depthNorm)
          : 1;
        const depthAlpha = p.alpha * depthFactor;
        const size3d = p.size * p.persp;

        if (p.isPetal) {
          const scaleY = galaxyPhase === "gather" && p.departed
            ? 0.85 + 0.15 * Math.cos(p.flip * 0.5)
            : 0.55 + 0.45 * Math.cos(p.flip);
          drawPetalSprite(p.x, p.y, size3d, p.angle, scaleY, p.spriteIdx, depthAlpha);
        } else {
          if (p.trail.length > 1) {
            ctx.globalAlpha = depthAlpha * 0.48;
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = Math.max(0.9, size3d * 0.65);
            ctx.beginPath();
            for (let t = 0; t < p.trail.length; t++) {
              const pt = p.trail[t];
              if (t === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            }
            ctx.stroke();
          }

          const shimmer = 0.6 + 0.4 * Math.sin(time * 0.011 + idx * 1.7);
          if (p.isFlare) {
            drawWhiteFlare(p.x, p.y, size3d, depthAlpha * shimmer);
          } else {
            ctx.globalAlpha = depthAlpha * shimmer;
            ctx.fillStyle = p.starColor;
            ctx.shadowBlur = 11 * p.persp;
            ctx.shadowColor = "#ffffff";
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(1.1, size3d), 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }
      };

      // 前后分层绘制，展现 3D 立体银河光带 + 渐进柔光爱心光晕
      if (galaxyPhase === "swirl" || (galaxyPhase === "gather" && gatherNorm < 0.62)) {
        for (let i = 0; i < galaxyElements.length; i++) {
          if (galaxyElements[i].z3d < 0) drawGalaxyItem(galaxyElements[i], i);
        }

        // 斜向 3D 白色+淡粉银河光带（在汇集阶段慢慢淡去）
        const fadeOut = galaxyPhase === "gather" ? Math.max(0, 1 - gatherNorm / 0.58) : Math.sin(rawSwirlT * Math.PI);
        const ringAlpha = fadeOut * 0.36;
        if (ringAlpha > 0.005) {
          const ringR = minDim * 0.38 * radialExpand;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(tiltZ);
          ctx.scale(1, Math.sin(tiltX) + 0.06);
          const ringGrad = ctx.createRadialGradient(0, 0, ringR * 0.5, 0, 0, ringR * 1.44);
          ringGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
          ringGrad.addColorStop(0.46, `rgba(255, 210, 234, ${ringAlpha * 0.72})`);
          ringGrad.addColorStop(0.64, `rgba(255, 255, 255, ${ringAlpha * 0.95})`);
          ringGrad.addColorStop(0.82, `rgba(255, 198, 230, ${ringAlpha * 0.55})`);
          ringGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx.globalAlpha = 1;
          ctx.fillStyle = ringGrad;
          ctx.beginPath();
          ctx.arc(0, 0, ringR * 1.44, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        for (let i = 0; i < galaxyElements.length; i++) {
          if (galaxyElements[i].z3d >= 0) drawGalaxyItem(galaxyElements[i], i);
        }
      } else {
        if (galaxyPhase === "gather") {
          const auraStrength = Math.min(1, (gatherNorm - 0.45) / 0.55);
          if (auraStrength > 0) {
            const aura = ctx.createRadialGradient(cx, cy, 16, cx, cy, minDim * 0.44);
            aura.addColorStop(0, `rgba(255, 238, 248, ${0.32 * auraStrength})`);
            aura.addColorStop(0.5, `rgba(255, 196, 226, ${0.22 * auraStrength})`);
            aura.addColorStop(1, "rgba(255, 196, 226, 0)");
            ctx.globalAlpha = 1;
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(cx, cy, minDim * 0.44, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        for (let i = 0; i < galaxyElements.length; i++) {
          drawGalaxyItem(galaxyElements[i], i);
        }
      }

      if (galaxyPhase === "scatter" && galaxyElements.length === 0) {
        galaxyPhase = "idle";
      }
    }

    // 6. 鼠标/手指星尘拖尾
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.alpha -= sp.decay;
      if (sp.alpha <= 0) {
        sparkles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = sp.alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    requestAnimationFrame(animate);
  }

  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(animate);

  // 滑动留下温柔星尘拖尾（无烟花）
  let lastSparkleAt = 0;
  window.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - lastSparkleAt > 28) {
      spawnSparkleTrail(e.clientX, e.clientY, 2);
      lastSparkleAt = now;
    }
  });

  // 轻点空白处绽放一小簇温柔星尘光点（替代烟花）
  document.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button, input, textarea, .card-face, .swan-cake-stage, .editor-modal")) return;
    spawnSparkleTrail(e.clientX, e.clientY, 10);
  });

  // =========================================================
  // 6. 四幕诗意连贯剧情：
  //    粉蓝旋转木马转动 + 立即播放生日歌 → 粉色烟雾消融 → 淡粉花瓣+白色亮光 3D 斜向银河绕圈 → 缓缓逐渐汇集成爱心 → 弹出图一双面翻页贺卡 → 图二背景 + 缓缓旋转停下的双天鹅蛋糕
  // =========================================================
  const scenes = {
    box: $("scene-box"),
    heart: $("scene-heart"),
    letter: $("scene-letter"),
    cake: $("scene-cake")
  };
  const stepDots = Array.from(document.querySelectorAll(".step-dot"));
  const boxStageWrap = document.querySelector(".box-stage-wrap");
  const musicBoxBtn = $("musicBoxBtn");
  const heartOverlayText = $("heartOverlayText");

  let sequenceTimers = [];
  let isOpeningSequence = false;

  function clearSequenceTimers() {
    sequenceTimers.forEach((id) => clearTimeout(id));
    sequenceTimers = [];
  }

  function scheduleSeq(fn, delay) {
    const id = setTimeout(fn, delay);
    sequenceTimers.push(id);
    return id;
  }

  function switchScene(name) {
    Object.entries(scenes).forEach(([key, el]) => {
      el.classList.toggle("active", key === name);
    });
    stepDots.forEach((dot) => {
      dot.classList.toggle("active", dot.dataset.scene === name);
    });
    cakeFinaleActive = name === "cake";
    document.body.classList.toggle("cake-finale", cakeFinaleActive);
    if (cakeFinaleActive && floatingBalloons.length === 0) {
      initCakeFinaleDecor();
    }
  }

  function resetMusicBoxState() {
    clearSequenceTimers();
    isOpeningSequence = false;
    carouselTargetSpeed = 0.00032;
    document.body.classList.remove("smoke-over");
    musicBoxBtn.classList.remove("opening");
    boxStageWrap.classList.remove("dissolving");
    heartOverlayText.classList.remove("visible");
    pinkSmokePuffs.length = 0;
    if (galaxyElements.length > 0) {
      scatterGalaxyHeart();
    }
    switchScene("box");
  }

  function startCarouselSequence() {
    if (isOpeningSequence) return;
    isOpeningSequence = true;
    clearSequenceTimers();

    const rect = musicBoxBtn.getBoundingClientRect();
    const boxCx = rect.left + rect.width * 0.5;
    const boxCy = rect.top + rect.height * 0.52;

    // 1) 0ms：旋转木马欢快转动 + 金色发条 3D 转动 + 立即播放《生日快乐》歌！
    musicBoxBtn.classList.add("opening");
    carouselTargetSpeed = 0.0024;
    musicBox.start();

    // 2) 2300ms：旋转木马化作一团柔和粉色烟雾
    scheduleSeq(() => {
      document.body.classList.add("smoke-over");
      spawnPinkSmokeCloud(boxCx, boxCy);
    }, 2300);

    // 3) 2600ms：音乐盒在粉雾中温柔消散
    scheduleSeq(() => {
      boxStageWrap.classList.add("dissolving");
    }, 2600);

    // 4) 3150ms：粉色烟雾化作淡粉花瓣 + 大量白色亮光的 3D 斜向纵深银河，由屏幕内向外绕圈旋转 1.6 圈
    scheduleSeq(() => {
      switchScene("heart");
      startCircularPetalGalaxy(boxCx, boxCy);
    }, 3150);

    // 5) 6350ms：开始分批、缓缓、诗意地逐渐汇集成完整大爱心（历时 3.9 秒，绝不突然弹出！）
    scheduleSeq(() => {
      startGradualHeartGather();
    }, 6350);

    // 6) 9150ms：爱心基本汇集成型后，柔光祝福字慢慢浮现
    scheduleSeq(() => {
      heartOverlayText.classList.add("visible");
    }, 9150);

    // 7) 12450ms：爱心化作淡粉花瓣星雨散开，弹出图一法式生日贺卡封面！
    scheduleSeq(() => {
      heartOverlayText.classList.remove("visible");
      document.body.classList.remove("smoke-over");
      scatterGalaxyHeart();
      openLetterScene(false);
    }, 12450);
  }

  musicBoxBtn.addEventListener("click", startCarouselSequence);

  // 顶部导航直达
  stepDots.forEach((dot) => {
    dot.addEventListener("click", (e) => {
      e.stopPropagation();
      const target = dot.dataset.scene;
      if (target === "box") {
        resetMusicBoxState();
      } else if (target === "heart") {
        clearSequenceTimers();
        isOpeningSequence = false;
        document.body.classList.add("smoke-over");
        heartOverlayText.classList.remove("visible");
        switchScene("heart");
        spawnPinkSmokeCloud(width * 0.5, height * 0.5);
        scheduleSeq(() => startCircularPetalGalaxy(width * 0.5, height * 0.5), 420);
        scheduleSeq(() => startGradualHeartGather(), 3620);
        scheduleSeq(() => heartOverlayText.classList.add("visible"), 6420);
      } else if (target === "letter") {
        clearSequenceTimers();
        isOpeningSequence = false;
        document.body.classList.remove("smoke-over");
        heartOverlayText.classList.remove("visible");
        if (galaxyElements.length > 0) scatterGalaxyHeart();
        openLetterScene(false);
      } else if (target === "cake") {
        clearSequenceTimers();
        isOpeningSequence = false;
        document.body.classList.remove("smoke-over");
        heartOverlayText.classList.remove("visible");
        if (galaxyElements.length > 0) scatterGalaxyHeart();
        enterCakeFinale();
      }
    });
  });

  // =========================================================
  // 7. 第三幕：双面 3D 翻页生日贺卡（正面图一封面 -> 点击翻转内页读打字机祝福信）
  // =========================================================
  const flipCardInner = $("flipCardInner");
  const cardCoverBtn = $("cardCoverBtn");
  const cardInsideScroll = $("cardInsideScroll");
  const letterBody = $("letterBody");
  const letterFooter = $("letterFooter");
  const btnSkipTyping = $("btnSkipTyping");
  const letterDoneActions = $("letterDoneActions");

  let typingToken = 0;
  let letterAlreadyRead = false;

  function openLetterScene(startFlipped = false) {
    switchScene("letter");
    if (startFlipped) {
      flipCardInner.classList.add("flipped");
      startTypewriter();
    } else {
      flipCardInner.classList.remove("flipped");
    }
  }

  function flipOpenGreetingCard() {
    flipCardInner.classList.add("flipped");
    if (!letterAlreadyRead) {
      startTypewriter();
    }
  }

  cardCoverBtn.addEventListener("click", flipOpenGreetingCard);
  cardCoverBtn.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      flipOpenGreetingCard();
    }
  });

  $("btnFlipToCover").addEventListener("click", () => {
    flipCardInner.classList.remove("flipped");
  });

  function finishTypingUI() {
    letterAlreadyRead = true;
    btnSkipTyping.classList.add("hidden");
    letterFooter.classList.remove("hidden");
    letterDoneActions.classList.remove("hidden");
    requestAnimationFrame(() => {
      cardInsideScroll.scrollTo({ top: cardInsideScroll.scrollHeight, behavior: "smooth" });
    });
  }

  function renderFullLetter() {
    typingToken++;
    letterBody.innerHTML = "";
    CONFIG.letter.paragraphs.forEach((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      letterBody.appendChild(p);
    });
    finishTypingUI();
  }

  async function startTypewriter() {
    const myToken = ++typingToken;
    letterAlreadyRead = false;
    letterBody.innerHTML = "";
    letterFooter.classList.add("hidden");
    letterDoneActions.classList.add("hidden");
    btnSkipTyping.classList.remove("hidden");

    const cursor = document.createElement("span");
    cursor.className = "typing-cursor";

    for (let pIdx = 0; pIdx < CONFIG.letter.paragraphs.length; pIdx++) {
      if (myToken !== typingToken) return;
      const text = CONFIG.letter.paragraphs[pIdx];
      const p = document.createElement("p");
      letterBody.appendChild(p);

      for (let i = 0; i < text.length; i++) {
        if (myToken !== typingToken) return;
        p.textContent = text.slice(0, i + 1);
        p.appendChild(cursor);
        cardInsideScroll.scrollTop = cardInsideScroll.scrollHeight;
        await new Promise((r) => setTimeout(r, CONFIG.typingSpeedMs));
      }
      if (pIdx < CONFIG.letter.paragraphs.length - 1) {
        await new Promise((r) => setTimeout(r, 240));
      }
    }

    if (myToken !== typingToken) return;
    cursor.remove();
    finishTypingUI();
  }

  btnSkipTyping.addEventListener("click", renderFullLetter);

  // =========================================================
  // 8. 第四幕：图二粉金派对实景背景 + 缓缓 3D 旋转停下的三层双天鹅公主蛋糕（无烟花）
  // =========================================================
  const cakeStage = $("cakeStage");
  const swanCakeWrap = document.querySelector(".swan-cake-wrap");

  function enterCakeFinale() {
    document.body.classList.remove("smoke-over");
    initCakeFinaleDecor();
    switchScene("cake");
    if (swanCakeWrap) {
      swanCakeWrap.classList.remove("spin-reveal");
      void swanCakeWrap.offsetWidth;
      swanCakeWrap.classList.add("spin-reveal");
    }
    if (!musicBox.isPlaying) {
      musicBox.start();
    }
  }

  $("btnRevealCake").addEventListener("click", enterCakeFinale);

  // 轻触蛋糕撒落温柔星尘光点（无烟花）
  cakeStage.addEventListener("click", (e) => {
    spawnSparkleTrail(e.clientX, e.clientY, 18);
  });

  $("btnBackLetter").addEventListener("click", () => {
    openLetterScene(false);
  });

  $("btnReplayAll").addEventListener("click", () => {
    musicBox.stop();
    letterAlreadyRead = false;
    resetMusicBoxState();
  });

  // =========================================================
  // 9. 自己填写贺卡 & 一键生成专属分享链接（#gift=...，纯静态 GitHub Pages 完美运行）
  // =========================================================
  const btnCustomize = $("btnCustomize");
  const editorModal = $("editorModal");
  const btnCloseEditor = $("btnCloseEditor");
  const editName = $("editName");
  const editGreeting = $("editGreeting");
  const editMessage = $("editMessage");
  const editSignature = $("editSignature");
  const editDate = $("editDate");
  const btnApplyPreview = $("btnApplyPreview");
  const btnCopyShareLink = $("btnCopyShareLink");
  const shareResult = $("shareResult");
  const shareStatus = $("shareStatus");
  const shareLinkInput = $("shareLinkInput");
  const btnOpenRecipient = $("btnOpenRecipient");

  function openEditorModal() {
    editName.value = CONFIG.recipientName;
    editGreeting.value = CONFIG.letter.greeting || "";
    editMessage.value = CONFIG.letter.paragraphs.join("\n");
    editSignature.value = CONFIG.letter.signature;
    editDate.value = CONFIG.letter.date;
    shareResult.classList.add("hidden");
    editorModal.classList.remove("hidden");
  }

  function closeEditorModal() {
    editorModal.classList.add("hidden");
  }

  function readEditorForm() {
    const name = editName.value.trim() || "特别的你";
    const greeting = editGreeting.value.trim();
    const rawLines = editMessage.value
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const paragraphs = rawLines.length ? rawLines : ["生日快乐！愿你岁岁常欢愉，年年皆胜意！"];
    const signature = editSignature.value.trim() || "祝你永远明媚快乐的人";
    const date = editDate.value.trim() || "写于星光与玫瑰之下 · Happy Birthday";
    return { name, greeting, paragraphs, signature, date };
  }

  function applyFormToCurrentPage() {
    const form = readEditorForm();
    CONFIG.recipientName = form.name;
    CONFIG.letter.greeting = form.greeting;
    CONFIG.letter.paragraphs = form.paragraphs;
    CONFIG.letter.signature = form.signature;
    CONFIG.letter.date = form.date;
    letterAlreadyRead = false;
    applyConfigToDOM();
    return form;
  }

  function buildShareUrl(form) {
    const payload = {
      n: form.name,
      g: form.greeting,
      p: form.paragraphs,
      s: form.signature,
      d: form.date
    };
    const encoded = encodeGiftPayload(payload);
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}#gift=${encoded}`;
  }

  btnCustomize.addEventListener("click", (e) => {
    e.stopPropagation();
    openEditorModal();
  });

  btnCloseEditor.addEventListener("click", closeEditorModal);
  editorModal.addEventListener("click", (e) => {
    if (e.target === editorModal) closeEditorModal();
  });

  btnApplyPreview.addEventListener("click", () => {
    applyFormToCurrentPage();
    closeEditorModal();
    openLetterScene(true);
  });

  btnCopyShareLink.addEventListener("click", async () => {
    const form = applyFormToCurrentPage();
    const shareUrl = buildShareUrl(form);
    shareLinkInput.value = shareUrl;
    shareResult.classList.remove("hidden");

    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      shareLinkInput.focus();
      shareLinkInput.select();
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }
    }

    shareStatus.textContent = copied
      ? "✨ 专属礼物链接已生成并复制到剪贴板！直接发给 TA 即可打开："
      : "✨ 专属礼物链接已生成！全选下方链接复制发给 TA 即可：";
  });

  btnOpenRecipient.addEventListener("click", () => {
    const url = shareLinkInput.value.trim();
    if (!url) return;
    window.open(url, "_blank", "noopener");
  });
})();
