/* Playbook film: plays on its own, sound is the visitor's choice and keeps going while they scroll. */
(function () {
  "use strict";
  var v = document.querySelector(".pb-reel"), btn = document.querySelector(".pb-snd"), mini = document.querySelector(".pb-mini");
  if (!v || !btn) return;
  var on = false, inView = true;
  function play() { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  function paint() {
    btn.setAttribute("aria-pressed", String(on));
    btn.querySelector("span").textContent = on ? "Sound off" : "Sound on";
    if (mini) mini.hidden = !(on && !inView);
  }
  function set(next) { on = next; v.muted = !on; if (on) play(); paint(); }
  btn.addEventListener("click", function () { set(!on); });
  if (mini) mini.addEventListener("click", function () { set(false); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { inView = es[0].isIntersecting; paint(); }).observe(v);
  }
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) { v.removeAttribute("autoplay"); v.pause(); }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && (on || !calm)) play(); });
  if (!calm) play();
})();
