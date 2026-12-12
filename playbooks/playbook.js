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
  var reel = document.querySelector(".pb-reel");
  if (reel && window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { reel.removeAttribute("autoplay"); reel.pause(); }
})();
