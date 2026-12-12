/* Playbooks: copy buttons and a small toast. No tracking, no storage. */
(function () {
  "use strict";
  var toastT = 0;
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg; t.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove("on"); }, 2200);
  }
  function copyText(txt) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(txt);
    return new Promise(function (res, rej) {
      var ta = document.createElement("textarea");
      ta.value = txt; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { if (document.execCommand("copy")) res(); else rej(); } catch (e) { rej(e); }
      document.body.removeChild(ta);
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll(".copy[data-copy]"), function (btn) {
    btn.addEventListener("click", function () {
      var pre = document.getElementById(btn.getAttribute("data-copy"));
      copyText(pre.textContent).then(function () {
        btn.classList.add("ok"); btn.textContent = "Copied ✓";
        setTimeout(function () { btn.classList.remove("ok"); btn.textContent = "Copy prompt"; }, 2000);
        toast("Copied. Paste it into your AI tool.");
      }, function () {
        var r = document.createRange(); r.selectNodeContents(pre);
        var s = getSelection(); s.removeAllRanges(); s.addRange(r);
        toast("Press copy on your keyboard or phone.");
      });
    });
  });
})();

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
