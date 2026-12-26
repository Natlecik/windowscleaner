/* SweepByte - pasek z kodem rabatowym i nawigacja na podstronach (poradniki). Bez ciasteczek i śledzenia. */
(() => {
  "use strict";
  const bar = document.getElementById("promoBar");
  if (bar) {
    let hidden = false;
    try { hidden = sessionStorage.getItem("wcPromoHidden") === "1"; } catch (e) {}
    const hide = () => { bar.classList.add("gone"); document.body.classList.remove("has-promo"); };
    if (hidden) hide(); else document.body.classList.add("has-promo");
    const close = bar.querySelector(".promo-close");
    if (close) close.addEventListener("click", () => { hide(); try { sessionStorage.setItem("wcPromoHidden", "1"); } catch (e) {} });
  }
  // Podstrony bez main.js: menu mobilne i tło nawigacji przy przewijaniu.
  if (!document.body.classList.contains("guide")) return;
  const nav = document.getElementById("nav"), burger = document.getElementById("burger"), links = document.getElementById("navLinks");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 30);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  burger.addEventListener("click", () => { const open = links.classList.toggle("open"); burger.setAttribute("aria-expanded", open); });
  links.querySelectorAll("a").forEach(a => a.addEventListener("click", () => { links.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); }));
})();
