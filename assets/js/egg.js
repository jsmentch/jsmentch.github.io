/* A small secret. A tibbie keeps watch at the bottom of the page; click him, or type his name. */
(function () {
  "use strict";
  var HOME = "https://tibbies.party/";
  var IMG = "/assets/tibbies/egg.png";
  if (location.pathname.indexOf("/tibbies/") === 0) return;

  function css() {
    if (document.getElementById("tibbie-egg-css")) return;
    var s = document.createElement("style");
    s.id = "tibbie-egg-css";
    s.textContent =
      ".tibbie-egg{display:inline-block;width:24px;height:24px;background:url(" + IMG + ") 0 0/120px 24px no-repeat;" +
      "image-rendering:pixelated;opacity:.38;vertical-align:middle;margin-left:10px;transition:opacity .2s,transform .2s;transform-origin:50% 100%}" +
      ".tibbie-egg:hover,.tibbie-egg:focus-visible{opacity:1;transform:scale(1.5)}" +
      ".tibbie-run{position:fixed;left:0;bottom:6px;width:24px;height:24px;z-index:99999;pointer-events:none;" +
      "background:url(" + IMG + ") -24px 0/120px 24px no-repeat;image-rendering:pixelated;transform:translateX(-60px) scale(2);transform-origin:0 100%}" +
      "@media (prefers-reduced-motion: reduce){.tibbie-egg{transition:none}}";
    document.head.appendChild(s);
  }

  function plant() {
    var foot = document.querySelector(".site-footer .wrap p") || document.querySelector("footer p") || document.querySelector("footer");
    if (!foot || document.querySelector(".tibbie-egg")) return;
    css();
    var a = document.createElement("a");
    a.className = "tibbie-egg";
    a.href = HOME;
    a.title = "woof";
    a.setAttribute("aria-label", "Little Lions, a Tibetan spaniel game");
    foot.appendChild(a);
  }

  // type "tibbie" or "francois" anywhere and one trots across the page to fetch you
  var typed = "", going = false;
  function trot() {
    if (going) return;
    going = true;
    css();
    var reduce = false;
    try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    if (reduce) { location.href = HOME; return; }
    var d = document.createElement("div");
    d.className = "tibbie-run";
    document.body.appendChild(d);
    var t0 = null, w = window.innerWidth;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var t = (ts - t0) / 1000, x = -60 + t * Math.max(260, w / 2.4);
      d.style.transform = "translateX(" + Math.round(x) + "px) scale(2)";
      d.style.backgroundPosition = -(24 + 24 * (Math.floor(t * 9) % 4)) + "px 0";
      if (x < w + 20) window.requestAnimationFrame(step); else location.href = HOME;
    }
    window.requestAnimationFrame(step);
  }
  document.addEventListener("keydown", function (e) {
    var el = e.target, tag = el && el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (el && el.isContentEditable)) return;
    if (e.metaKey || e.ctrlKey || e.altKey || !e.key || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-12);
    if (/tibbie$|francois$|fran\u00e7ois$/.test(typed)) trot();
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", plant); else plant();
  try { console.log("%c\uD83D\uDC3E psst: " + HOME, "color:#f2c040"); } catch (e) {}
})();
