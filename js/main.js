/* SweepByte - animacje strony. Czysty JavaScript, bez bibliotek i bez śledzenia. */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const COLORS = ["#8b5cf6", "#3b82f6", "#22d3ee", "#2ee6a6", "#ffb547", "#f472b6", "#ffffff"];

  /* ───────────── Ekran ładowania ───────────── */
  document.body.classList.add("loading");
  const loader = $("#loader"), bar = $("#loaderBar");
  const imgs = $$("img").filter(i => i.loading !== "lazy");
  let loaded = 0;
  const step = () => { loaded++; bar.style.width = `${Math.min(100, (loaded / Math.max(1, imgs.length)) * 100)}%`; };
  imgs.forEach(i => (i.complete ? step() : (i.addEventListener("load", step), i.addEventListener("error", step))));
  const started = performance.now();
  const finishLoading = () => {
    bar.style.width = "100%";
    setTimeout(() => {
      loader.classList.add("done");
      setTimeout(() => { loader.style.display = "none"; }, 800); // po zniknięciu: koniec animacji logo w tle
      document.body.classList.remove("loading");
      playHero();
    }, Math.max(0, 900 - (performance.now() - started)));
  };
  if (document.readyState === "complete") finishLoading(); else addEventListener("load", finishLoading);
  setTimeout(() => !loader.classList.contains("done") && finishLoading(), 3500); // awaryjnie

  /* ───────────── Tekst rozbity na litery ───────────── */
  function split(el) {
    let i = 0;
    $$(".line", el).forEach(line => {
      const nodes = [...line.childNodes];
      line.textContent = "";
      nodes.forEach(n => {
        if (n.nodeType === 1 && n.classList.contains("shimmer")) {
          // Gradientowy fragment animujemy jako całość (gradient zostaje ciągły).
          n.classList.add("char"); n.style.setProperty("--i", i++); line.appendChild(n); return;
        }
        [...n.textContent].forEach(ch => {
          const s = document.createElement("span");
          s.className = "char"; s.textContent = ch === " " ? " " : ch; s.style.setProperty("--i", i++);
          line.appendChild(s);
        });
      });
    });
  }
  $$("[data-split]").forEach(split);
  function playHero() { $(".hero-title").classList.add("split-in"); revealHeroBits(); }
  function revealHeroBits() { $$(".hero .reveal").forEach((el, k) => { el.style.setProperty("--rd", `${300 + k * 120}ms`); el.classList.add("in"); }); }

  /* ───────────── Pojawianie się przy przewijaniu ───────────── */
  const revealIO = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const sibs = [...el.parentElement.children].filter(c => c.classList.contains("reveal"));
      el.style.setProperty("--rd", `${Math.min(sibs.indexOf(el), 8) * 90}ms`);
      el.classList.add("in");
      revealIO.unobserve(el);
    });
  }, { threshold: .14, rootMargin: "0px 0px -6% 0px" });
  $$(".reveal").filter(el => !el.closest(".hero")).forEach(el => revealIO.observe(el));

  // Tytuł końcowy też wjeżdża literami, gdy pojawi się na ekranie.
  new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("split-in"); o.unobserve(e.target); burstAt(innerWidth / 2, e.boundingClientRect.top + 60, 60); } }), { threshold: .5 })
    .observe($(".final-title"));

  /* ───────────── Wydajność: animacje poza ekranem stoją ───────────── */
  const onScreen = new WeakMap();
  const offIO = new IntersectionObserver(es => es.forEach(e => {
    onScreen.set(e.target, e.isIntersecting);
    e.target.classList.toggle("anim-off", !e.isIntersecting);
  }), { rootMargin: "200px 0px" });
  [...$$("main > section"), $("#promoBar")].filter(Boolean).forEach(el => offIO.observe(el));
  const visible = el => onScreen.get(el) !== false;

  /* ───────────── Liczniki ───────────── */
  const countIO = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, to = +el.dataset.count, suf = el.dataset.suffix || "", t0 = performance.now(), dur = 1800;
    const tick = now => {
      const p = Math.min(1, (now - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - p, 4)));
      el.textContent = v + suf;
      if (p < 1) requestAnimationFrame(tick); else el.animate([{ transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 500, easing: "cubic-bezier(.34,1.56,.64,1)" });
    };
    requestAnimationFrame(tick); countIO.unobserve(el);
  }), { threshold: .6 });
  $$("[data-count]").forEach(el => countIO.observe(el));

  /* ───────────── Efekt „szyfrowania” etykiet ───────────── */
  const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+=<>/\\0123456789";
  function scramble(el) {
    const target = el.dataset.text || (el.dataset.text = el.textContent);
    let frame = 0;
    const total = target.length * 3;
    const run = () => {
      el.textContent = [...target].map((ch, i) => (ch === " " ? " " : i < frame / 3 ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join("");
      if (++frame <= total) requestAnimationFrame(run); else el.textContent = target;
    };
    run();
  }
  const scrIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { scramble(e.target); scrIO.unobserve(e.target); } }), { threshold: 1 });
  $$(".scramble").forEach(el => { scrIO.observe(el); el.addEventListener("mouseenter", () => scramble(el)); });

  /* ───────────── Pasek postępu, nawigacja, „do góry” ───────────── */
  const nav = $("#nav"), prog = $("#progress"), toTop = $("#toTop"), navLinks = $("#navLinks");
  let lastY = scrollY, scrollQueued = false;
  const onScroll = () => {
    scrollQueued = false;
    // Najpierw wszystkie odczyty (układ liczony raz), potem zapisy - bez wymuszonego przeliczania w pętli.
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight, stepsTop = steps.getBoundingClientRect().top;
    prog.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    nav.classList.toggle("scrolled", y > 30);
    nav.classList.toggle("hidden", y > 500 && y > lastY && !navLinks.classList.contains("open"));
    toTop.classList.toggle("show", y > 900);
    lastY = y;
    drawSteps(stepsTop);
  };
  addEventListener("scroll", () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  toTop.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));
  const burger = $("#burger"), links = $("#navLinks");
  burger.addEventListener("click", () => { const open = links.classList.toggle("open"); burger.setAttribute("aria-expanded", open); });
  $$("a", links).forEach(a => a.addEventListener("click", () => { links.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); }));
  const secIO = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) $$("a", links).forEach(a => a.classList.toggle("active", a.getAttribute("href") === `#${e.target.id}`));
  }), { rootMargin: "-45% 0px -50% 0px" });
  $$("main section[id]").forEach(s => secIO.observe(s));

  /* ───────────── Linia kroków rysowana przy przewijaniu ───────────── */
  const stepsPath = $("#stepsPath"), steps = $("#steps");
  const pathLen = stepsPath.getTotalLength();
  stepsPath.style.strokeDasharray = pathLen;
  function drawSteps(top) {
    const p = Math.min(1, Math.max(0, (innerHeight - top) / (innerHeight * .8)));
    stepsPath.style.strokeDashoffset = pathLen * (1 - p);
  }
  onScroll();

  /* ───────────── Kursor ───────────── */
  const dot = $("#cursorDot"), ring = $("#cursorRing");
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
  let cursorOn = false, cursorRunning = false;
  const loop = () => {
    rx = lerp(rx, mx, .18); ry = lerp(ry, my, .18);
    dot.style.transform = `translate(${mx}px, ${my}px)`;
    ring.style.transform = `translate(${rx}px, ${ry}px)`;
    // Kursor stoi - pętla się zatrzymuje (wznawia ją ruch myszy), zamiast pracować w każdej klatce.
    if (Math.abs(mx - rx) + Math.abs(my - ry) > .1) requestAnimationFrame(loop); else cursorRunning = false;
  };
  addEventListener("pointermove", e => {
    mx = e.clientX; my = e.clientY;
    if (cursorOn && !cursorRunning) { cursorRunning = true; requestAnimationFrame(loop); }
  }, { passive: true });
  if (finePointer && !reduced) {
    document.body.classList.add("has-cursor");
    cursorOn = true; cursorRunning = true; loop();
    document.addEventListener("pointerover", e => ring.classList.toggle("hover", !!e.target.closest("a, button, summary, .card, .never-item")));
    addEventListener("pointerdown", () => ring.classList.add("press"));
    addEventListener("pointerup", () => ring.classList.remove("press"));
    document.addEventListener("pointerleave", () => document.body.classList.remove("has-cursor"));
    document.addEventListener("pointerenter", () => document.body.classList.add("has-cursor"));
  }

  /* ───────────── Przyciski magnetyczne + fala ───────────── */
  if (finePointer && !reduced) {
    $$(".magnetic").forEach(b => {
      b.addEventListener("pointermove", e => {
        const r = b.getBoundingClientRect();
        b.style.setProperty("--bx", `${(e.clientX - r.left - r.width / 2) * .25}px`);
        b.style.setProperty("--by", `${(e.clientY - r.top - r.height / 2) * .35}px`);
      });
      b.addEventListener("pointerleave", () => { b.style.setProperty("--bx", "0px"); b.style.setProperty("--by", "0px"); });
    });
  }
  $$(".btn").forEach(b => b.addEventListener("pointerdown", e => {
    const r = b.getBoundingClientRect(), s = document.createElement("span"), size = Math.max(r.width, r.height);
    s.className = "ripple"; s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.appendChild(s); setTimeout(() => s.remove(), 700);
  }));

  /* ───────────── Pochylanie 3D z odblaskiem ───────────── */
  if (finePointer && !reduced) {
    $$(".tilt").forEach(el => {
      const max = +el.dataset.tilt || 8;
      let glare = $(".glare, .device-glare", el);
      if (!glare) { glare = document.createElement("div"); glare.className = "glare"; el.appendChild(glare); }
      el.addEventListener("pointermove", e => {
        const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.transition = "transform .15s ease-out";
        el.style.transform = `perspective(1000px) rotateX(${(.5 - py) * max}deg) rotateY(${(px - .5) * max}deg) scale(1.015)`;
        el.style.setProperty("--gx", `${px * 100}%`); el.style.setProperty("--gy", `${py * 100}%`); el.style.setProperty("--go", 1);
      });
      el.addEventListener("pointerleave", () => { el.style.transition = ""; el.style.transform = ""; el.style.setProperty("--go", 0); });
    });
    // Reflektor na kartach
    $$(".spot").forEach(el => el.addEventListener("pointermove", e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`); el.style.setProperty("--my", `${e.clientY - r.top}px`);
    }));
    // Paralaksa elementów hero
    const hv = $("#heroVisual"), chips = $$(".chip", hv), orbits = $$(".orbit", hv);
    $("#hero").addEventListener("pointermove", e => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      chips.forEach((c, i) => { const k = 14 + i * 8; c.style.transform = `translate(${x * k}px, ${y * k}px)`; });
      orbits.forEach((o, i) => { o.style.translate = `${x * (20 + i * 20)}px ${y * (20 + i * 20)}px`; });
    });
  }

  /* ───────────── Wykres procesora w hero ───────────── */
  const sparkLine = $("#sparkLine"), sparkArea = $("#sparkArea"), cpuNum = $("#cpuNum");
  const cpu = Array.from({ length: 30 }, () => rand(5, 20));
  function drawSpark() {
    const w = 120, h = 34, pts = cpu.map((v, i) => [i * (w / (cpu.length - 1)), h - 2 - (v / 100) * (h - 4) * 2.2]);
    const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${Math.max(2, p[1]).toFixed(1)}`).join(" ");
    sparkLine.setAttribute("d", d); sparkArea.setAttribute("d", `${d} L${w} ${h} L0 ${h} Z`);
  }
  drawSpark();
  const heroSec = $("#hero");
  setInterval(() => {
    if (!visible(heroSec)) return;
    const last = cpu[cpu.length - 1];
    let next = Math.min(42, Math.max(3, last + rand(-6, 6)));
    if (Math.random() < .08) next = rand(26, 40);
    cpu.shift(); cpu.push(next); drawSpark(); cpuNum.textContent = Math.round(next);
  }, 700);

  /* ───────────── Teksty: angielski (domyślny) albo polski (<html lang="pl">) ───────────── */
  const PL = document.documentElement.lang === "pl";
  const T = PL ? {
    t1: "# podgląd - nic nie jest uruchamiane", t2: "# każda zmiana: kopia → zastosowanie → dziennik",
    a: [["Kopia zapasowa: SubscribedContent-338388Enabled = 1", "info"], ["Ustawiono SubscribedContent-338388Enabled = 0", ""], ["Ustawiono SilentInstalledAppsEnabled = 0", ""], ["Gotowe - 3 zmiany, kopia w backups\\", "ok"]],
    r: [["Cofanie z kopii zapasowej…", "info"], ["Przywrócono SubscribedContent-338388Enabled = 1", ""], ["Przywrócono SilentInstalledAppsEnabled = 1", ""], ["Stan sprzed zmiany przywrócony", "ok"]],
    applied: "Zastosowano", notApplied: "Nie zastosowano", doneToast: "Gotowe! Zmiana zastosowana ✓", undoToast: "Cofnięto - wszystko jak było ↺",
    pay: "Przechodzę do bezpiecznej płatności…", turbo: "Tryb turbo aktywowany 🚀 (tylko na tej stronie)", locale: "pl-PL",
  } : {
    t1: "# preview - nothing is executed", t2: "# every change: backup → apply → log",
    a: [["Backup: SubscribedContent-338388Enabled = 1", "info"], ["Set SubscribedContent-338388Enabled = 0", ""], ["Set SilentInstalledAppsEnabled = 0", ""], ["Done - 3 changes, backup in backups\\", "ok"]],
    r: [["Restoring from backup…", "info"], ["Restored SubscribedContent-338388Enabled = 1", ""], ["Restored SilentInstalledAppsEnabled = 1", ""], ["State from before the change restored", "ok"]],
    applied: "Applied", notApplied: "Not applied", doneToast: "Done! Change applied ✓", undoToast: "Undone - everything is back as it was ↺",
    pay: "Going to secure checkout…", turbo: "Turbo mode activated 🚀 (this page only)", locale: "en-GB",
  };

  /* ───────────── Terminal z podglądem komend ───────────── */
  const term = $("#termText");
  const script = [
    [T.t1, "c"],
    ["sfc /scannow", ""],
    ["DISM /Online /Cleanup-Image /ScanHealth", ""],
    ["Optimize-Volume -DriveLetter C -ReTrim", ""],
    ["ipconfig /flushdns", ""],
    [T.t2, "c"],
  ];
  let li = 0, ci = 0, lines = [];
  const termSec = term.closest("section");
  function typeTerm() {
    if (!visible(termSec)) { setTimeout(typeTerm, 500); return; }
    if (li >= script.length) { setTimeout(() => { li = 0; ci = 0; lines = []; typeTerm(); }, 2600); return; }
    const [txt, cls] = script[li];
    ci++;
    const cur = txt.slice(0, ci);
    const html = lines.join("") + `<span class="${cls}">${cls ? "" : "&gt; "}${cur}</span><span class="caret"></span>`;
    term.innerHTML = html;
    if (ci >= txt.length) { lines.push(`<span class="${cls}">${cls ? "" : "&gt; "}${txt}</span>\n`); li++; ci = 0; setTimeout(typeTerm, 420); }
    else setTimeout(typeTerm, rand(18, 55));
  }
  new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { typeTerm(); o.disconnect(); } }), { threshold: .4 }).observe(term);

  /* ───────────── Interaktywne demo ───────────── */
  const dApply = $("#demoApply"), dRevert = $("#demoRevert"), dLog = $("#demoLog"), dState = $("#demoState"), dBackup = $("#demoBackup"), dCard = $("#demoCard");
  const ringFg = $("#ringFg"), ringText = $("#ringText"), C = 2 * Math.PI * 52;
  ringFg.style.strokeDasharray = C; ringFg.style.strokeDashoffset = C;
  const now = () => new Date().toLocaleTimeString(T.locale, { hour12: false });
  const log = (text, cls = "") => { const s = document.createElement("span"); s.className = "ln"; s.innerHTML = `<span class="t">${now()}</span><span class="${cls}">${text}</span>`; dLog.appendChild(s); };
  const setRing = n => { ringFg.style.strokeDashoffset = C * (1 - n / 4); ringText.textContent = `${n}/4`; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function runDemo(apply) {
    dApply.disabled = dRevert.disabled = true;
    dLog.innerHTML = "";
    const steps = apply ? T.a : T.r;
    for (let i = 0; i < steps.length; i++) { log(...steps[i]); setRing(apply ? i + 1 : 3 - i); await wait(420); }
    if (apply) {
      dState.textContent = T.applied; dState.className = "tag ok pop"; dBackup.hidden = false; dBackup.classList.add("pop");
      dCard.classList.add("applied"); dRevert.disabled = false;
      const r = dApply.getBoundingClientRect(); burstAt(r.left + r.width / 2, r.top + r.height / 2, 90); toast(T.doneToast);
    } else {
      dState.textContent = T.notApplied; dState.className = "tag pop"; dBackup.hidden = true; dCard.classList.remove("applied"); dApply.disabled = false; setRing(0);
      toast(T.undoToast);
    }
  }
  dApply.addEventListener("click", () => runDemo(true));
  dRevert.addEventListener("click", () => runDemo(false));

  /* ───────────── Ekrany (scrollytelling) ───────────── */
  const shots = $$(".show-frame img"), dots = $$(".show-dots i");
  const showIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const n = +e.target.dataset.shot;
    $$(".show-step").forEach(s => s.classList.toggle("active", s === e.target));
    shots.forEach((s, i) => s.classList.toggle("active", i === n));
    dots.forEach((d, i) => d.classList.toggle("on", i === n));
  }), { rootMargin: "-45% 0px -45% 0px" });
  $$(".show-step").forEach(s => showIO.observe(s));

  /* ───────────── FAQ: otwarta jedna odpowiedź naraz ───────────── */
  $$(".faq details").forEach(d => d.addEventListener("toggle", () => { if (d.open) $$(".faq details").forEach(o => o !== d && (o.open = false)); }));

  /* ───────────── Toast ───────────── */
  const toastEl = $("#toast"); let toastT;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("show"), 2400); }

  /* ───────────── Cząsteczki w tle (sieć reagująca na mysz) ───────────── */
  const pc = $("#particles"), px = pc.getContext("2d");
  let pts = [], W = 0, H = 0, dpr = 1, bgRunning = !reduced, bgLast = 0;
  const LINK = 120, LINK2 = LINK * LINK, BUCKETS = 8, bucketPaths = Array.from({ length: BUCKETS }, () => []);
  const bucketStyle = Array.from({ length: BUCKETS }, (_, k) => `rgba(139,92,246,${(((k + .5) / BUCKETS) * .22).toFixed(4)})`);
  function sizeBg() {
    dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    pc.width = W * dpr; pc.height = H * dpr; px.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(90, (W * H) / 16000));
    pts = Array.from({ length: n }, () => ({ x: rand(0, W), y: rand(0, H), vx: rand(-.25, .25), vy: rand(-.25, .25), r: rand(.8, 2.2), c: COLORS[(Math.random() * 3) | 0] }));
  }
  function drawBg(now = performance.now()) {
    if (!bgRunning) return;
    // Ruch liczony na klatkę był projektowany pod 60 Hz: na ekranach 120/144 Hz rysujemy co drugą klatkę
    // (ten sam wygląd i tempo, o połowę mniej pracy).
    if (now - bgLast < 10) { requestAnimationFrame(drawBg); return; }
    bgLast = now;
    px.clearRect(0, 0, W, H);
    for (const p of pts) {
      const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
      if (d2 < 22000) { const f = (22000 - d2) / 22000 * .6; p.vx += dx / 140 * f * .1; p.vy += dy / 140 * f * .1; }
      p.vx *= .985; p.vy *= .985; p.vx += rand(-.01, .01); p.vy += rand(-.01, .01);
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = W; if (p.x > W) p.x = 0; if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
    }
    // Linie grupowane wg przezroczystości: 8 wywołań stroke() zamiast setek; pierwiastek tylko dla bliskich par.
    for (const bp of bucketPaths) bp.length = 0;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i], b = pts[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
      if (d2 < LINK2) bucketPaths[Math.min(BUCKETS - 1, ((1 - Math.sqrt(d2) / LINK) * BUCKETS) | 0)].push(a.x, a.y, b.x, b.y);
    }
    px.lineWidth = 1;
    for (let k = 0; k < BUCKETS; k++) {
      const bp = bucketPaths[k]; if (!bp.length) continue;
      px.strokeStyle = bucketStyle[k]; px.beginPath();
      for (let q = 0; q < bp.length; q += 4) { px.moveTo(bp[q], bp[q + 1]); px.lineTo(bp[q + 2], bp[q + 3]); }
      px.stroke();
    }
    for (const p of pts) { px.fillStyle = p.c; px.globalAlpha = .75; px.beginPath(); px.arc(p.x, p.y, p.r, 0, 7); px.fill(); }
    px.globalAlpha = 1;
    requestAnimationFrame(drawBg);
  }
  if (!reduced) { sizeBg(); drawBg(); addEventListener("resize", sizeBg); }
  document.addEventListener("visibilitychange", () => { const run = !document.hidden && !reduced; if (run && !bgRunning) { bgRunning = true; drawBg(); } else bgRunning = run; });

  /* ───────────── Konfetti i iskry (warstwa efektów) ───────────── */
  const fc = $("#fx"), fx = fc.getContext("2d");
  let bits = [], fxRunning = false;
  function sizeFx() { const r = Math.min(2, devicePixelRatio || 1); fc.width = innerWidth * r; fc.height = innerHeight * r; fx.setTransform(r, 0, 0, r, 0, 0); }
  sizeFx(); addEventListener("resize", sizeFx);
  function burstAt(x, y, n = 70, spread = 1) {
    if (reduced) return;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), s = rand(4, 13) * spread;
      bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - rand(2, 6), g: .32, life: 1, decay: rand(.008, .018), size: rand(4, 9), rot: rand(0, 6), vr: rand(-.3, .3), c: COLORS[(Math.random() * COLORS.length) | 0], shape: Math.random() < .5 ? 0 : 1 });
    }
    startFx();
  }
  function sparks(x, y) {
    if (reduced) return;
    for (let i = 0; i < 10; i++) { const a = rand(0, Math.PI * 2), s = rand(1.5, 4.5); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: .05, life: 1, decay: .04, size: rand(1.5, 3), rot: 0, vr: 0, c: COLORS[(Math.random() * 3) | 0], shape: 2 }); }
    startFx();
  }
  function rain(n = 160) {
    for (let i = 0; i < n; i++) bits.push({ x: rand(0, innerWidth), y: rand(-innerHeight, 0), vx: rand(-1, 1), vy: rand(2, 6), g: .05, life: 1, decay: .004, size: rand(5, 10), rot: rand(0, 6), vr: rand(-.2, .2), c: COLORS[(Math.random() * COLORS.length) | 0], shape: 3 });
    startFx();
  }
  function startFx() { if (!fxRunning) { fxRunning = true; requestAnimationFrame(drawFx); } }
  function drawFx() {
    fx.clearRect(0, 0, innerWidth, innerHeight);
    bits = bits.filter(b => b.life > 0 && b.y < innerHeight + 40);
    for (const b of bits) {
      b.vx *= .985; b.vy = b.vy * .985 + b.g; b.x += b.vx; b.y += b.vy; b.rot += b.vr; b.life -= b.decay;
      fx.save(); fx.globalAlpha = Math.max(0, b.life); fx.translate(b.x, b.y); fx.rotate(b.rot); fx.fillStyle = b.c;
      if (b.shape === 0) fx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
      else if (b.shape === 3) { fx.font = `900 ${b.size * 2}px Segoe UI, sans-serif`; fx.fillText("W", -b.size / 2, b.size / 2); }
      else { fx.shadowColor = b.c; fx.shadowBlur = b.shape === 2 ? 8 : 0; fx.beginPath(); fx.arc(0, 0, b.size / 2, 0, 7); fx.fill(); }
      fx.restore();
    }
    if (bits.length) requestAnimationFrame(drawFx); else { fxRunning = false; fx.clearRect(0, 0, innerWidth, innerHeight); }
  }
  // Iskry przy każdym kliknięciu
  addEventListener("pointerdown", e => sparks(e.clientX, e.clientY));

  // Konfetti przy przejściu do zakupu (zwykłe kliknięcie: krótka animacja, potem przejście)
  $$("[data-confetti]").forEach(a => a.addEventListener("click", e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || reduced) return;
    e.preventDefault();
    burstAt(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2, 110, 1.2);
    toast(T.pay);
    setTimeout(() => { location.href = a.href; }, 650);
  }));

  /* ───────────── Sekret: kod Konami ───────────── */
  const konami = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let kIdx = 0;
  addEventListener("keydown", e => {
    kIdx = e.key === konami[kIdx] ? kIdx + 1 : e.key === konami[0] ? 1 : 0;
    if (kIdx === konami.length) { kIdx = 0; rain(); toast(T.turbo); }
  });
})();
