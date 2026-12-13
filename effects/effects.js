/* Vikash Saravanan · 10 live effects + copy-ready prompts. No libraries, no network calls, no storage. */
(function () {
  "use strict";
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function now() { return performance.now(); }
  var FONT = "Mona, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  var SERIF = "Instr, Georgia, serif";

  /* ---------- prompts: brand fill, copy, progress ---------- */
  var brandIn = $("#brand"), ORIG = {}, done = {}, toastT = 0;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg; t.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove("on"); }, 2200);
  }
  function fill(pre) {
    var b = (brandIn.value || "").trim(), parts = ORIG[pre.id].split(/\[(BRAND)\]/);
    pre.textContent = "";
    parts.forEach(function (part, i) {
      if (i % 2 === 0) { pre.appendChild(document.createTextNode(part)); return; }
      var m = document.createElement("mark");
      m.textContent = b || "[" + part + "]";
      pre.appendChild(m);
    });
  }
  $$(".prompt").forEach(function (p) { ORIG[p.id] = p.textContent; fill(p); });
  if (brandIn) brandIn.addEventListener("input", function () { $$(".prompt").forEach(fill); });
  function progress() {
    var n = Object.keys(done).length;
    $("#count").textContent = n + " of 10 copied";
    $("#bar").style.width = n * 10 + "%";
    $$(".chips a").forEach(function (a, i) { a.classList.toggle("done", !!done[i + 1]); });
  }
  function copyText(txt) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(txt);
    return new Promise(function (res, rej) {
      var ta = document.createElement("textarea");
      ta.value = txt; ta.setAttribute("readonly", ""); ta.className = "defs";
      document.body.appendChild(ta); ta.select();
      try { if (document.execCommand("copy")) res(); else rej(); } catch (e) { rej(e); }
      document.body.removeChild(ta);
    });
  }
  function setPeek(btn, open) {
    var pre = document.getElementById(btn.getAttribute("aria-controls"));
    pre.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "Hide it" : "Read it";
  }
  $$(".copy").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var pre = document.getElementById(btn.getAttribute("data-copy"));
      var n = +btn.closest(".fx").getAttribute("data-n");
      copyText(pre.textContent).then(function () {
        done[n] = 1; progress();
        btn.classList.add("ok"); btn.textContent = "Copied ✓";
        setTimeout(function () { btn.classList.remove("ok"); btn.textContent = "Copy prompt"; }, 2000);
        toast((brandIn.value.trim() ? "Copied with your brand. " : "Copied. ") + "Paste it into your AI tool.");
      }, function () {
        setPeek(btn.nextElementSibling, true);
        var r = document.createRange(); r.selectNodeContents(pre);
        var s = getSelection(); s.removeAllRanges(); s.addRange(r);
        toast("Press copy on your keyboard or phone.");
      });
    });
  });
  $$(".peek").forEach(function (b) {
    b.addEventListener("click", function () { setPeek(b, b.getAttribute("aria-expanded") !== "true"); });
  });

  /* ---------- a stage for each demo ---------- */
  function Stage(el) {
    var s = this;
    s.el = el; s.vis = false; s.w = 1; s.h = 1; s.used = false;
    s.p = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, down: false, inside: false, last: -1e9, sx: 0, sy: 0 };
    s.cv = $("canvas", el);
    function pos(e) {
      var r = el.getBoundingClientRect();
      s.p.px = s.p.x; s.p.py = s.p.y;
      s.p.x = (e.clientX - r.left) / r.width;
      s.p.y = (e.clientY - r.top) / r.height;
      s.p.last = now();
    }
    el.addEventListener("pointerdown", function (e) {
      pos(e); s.p.px = s.p.x; s.p.py = s.p.y; s.p.sx = s.p.x; s.p.sy = s.p.y;
      s.p.down = true; s.p.inside = true;
      if (!s.used) { s.used = true; el.classList.add("used"); }
      if (el.setPointerCapture && e.pointerType !== "mouse") { try { el.setPointerCapture(e.pointerId); } catch (x) {} }
      if (s.onDown) s.onDown(s.p.x, s.p.y, e);
    });
    el.addEventListener("pointermove", function (e) {
      pos(e); s.p.inside = true;
      if (!s.used && e.pointerType === "mouse") { s.used = true; el.classList.add("used"); }
      if (s.onMove) s.onMove(s.p.x, s.p.y, e);
    });
    function up(e) { if (!s.p.down) return; s.p.down = false; if (s.onUp) s.onUp(e); }
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", function (e) { s.p.inside = false; up(e); });
  }
  Stage.prototype.size = function () {
    var r = this.el.getBoundingClientRect();
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    if (this.cv && !this.gl) { this.cv.width = Math.round(this.w * DPR); this.cv.height = Math.round(this.h * DPR); }
    if (this.onSize) this.onSize();
  };
  Stage.prototype.idle = function (ms) { return !this.p.down && now() - this.p.last > (ms || 2500); };
  /* 0 = the demo is entering at the bottom of the screen, 1 = leaving at the top */
  Stage.prototype.scrollP = function () {
    var r = this.el.getBoundingClientRect(), vh = window.innerHeight;
    return clamp((vh - r.top) / (vh + r.height), 0, 1);
  };

  /* small WebGL helper */
  function glInit(s, vsrc, fsrc) {
    var gl = null;
    try { gl = s.cv.getContext("webgl", { antialias: true, premultipliedAlpha: false }); } catch (e) { gl = null; }
    if (!gl) return null;
    function sh(t, src) { var o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vsrc));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fsrc));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    s.gl = gl;
    return { gl: gl, pr: pr };
  }
  function texFrom(gl, unit, src, filter) {
    var t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter || gl.LINEAR);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    return t;
  }
  function glSize(s) {
    var w = Math.round(s.w * DPR), h = Math.round(s.h * DPR);
    if (s.cv.width !== w || s.cv.height !== h) { s.cv.width = w; s.cv.height = h; }
    s.gl.viewport(0, 0, w, h);
  }

  var MAKERS = {};

  /* ---------- 1 · glass shatter ---------- */
  MAKERS.shatter = function (s) {
    var c = s.cv.getContext("2d"), front = document.createElement("canvas"), back = document.createElement("canvas");
    var shards = null, cracks = [], t0 = 0, bx = 0, by = 0, nextAuto = now() + 2200, fadeIn = 1;
    function paint() {
      var W = s.cv.width, H = s.cv.height;
      front.width = back.width = W; front.height = back.height = H;
      var f = front.getContext("2d"), g = f.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "#0d1b3e"); g.addColorStop(0.55, "#0b94de"); g.addColorStop(1, "#45d9d2");
      f.fillStyle = g; f.fillRect(0, 0, W, H);
      f.fillStyle = "rgba(255,255,255,.08)";
      for (var i = 0; i < 7; i++) { f.beginPath(); f.arc(W * (0.08 + i * 0.15), H * (0.25 + 0.5 * ((i * 37) % 10) / 10), W * 0.12, 0, 7); f.fill(); }
      f.fillStyle = "#fff"; f.textAlign = "center"; f.textBaseline = "middle";
      f.font = "900 " + Math.round(H * 0.2) + "px " + FONT; f.fillText("TAP ME", W / 2, H * 0.45);
      f.font = "500 " + Math.round(H * 0.052) + "px " + FONT; f.fillText("the whole screen breaks like glass", W / 2, H * 0.62);
      var b = back.getContext("2d");
      b.fillStyle = "#0b0b0c"; b.fillRect(0, 0, W, H);
      var rg = b.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.6);
      rg.addColorStop(0, "rgba(246,197,50,.16)"); rg.addColorStop(1, "rgba(246,197,50,0)");
      b.fillStyle = rg; b.fillRect(0, 0, W, H);
      b.textAlign = "center"; b.textBaseline = "middle"; b.fillStyle = "#f6c532";
      b.font = "italic 400 " + Math.round(H * 0.2) + "px " + SERIF; b.fillText("You're in.", W / 2, H * 0.46);
      b.fillStyle = "#a3a09a"; b.font = "500 " + Math.round(H * 0.046) + "px " + FONT;
      b.fillText("Welcome to Logic Intelligence Technologies", W / 2, H * 0.63);
    }
    function breakAt(x, y) {
      var W = s.cv.width, H = s.cv.height, cols = 9, rows = 7, pts = [], i, j;
      bx = x * W; by = y * H;
      for (j = 0; j <= rows; j++) {
        pts[j] = [];
        for (i = 0; i <= cols; i++) {
          var jx = i > 0 && i < cols ? (Math.random() - 0.5) * W / cols * 0.8 : 0;
          var jy = j > 0 && j < rows ? (Math.random() - 0.5) * H / rows * 0.8 : 0;
          pts[j][i] = [i * W / cols + jx, j * H / rows + jy];
        }
      }
      shards = [];
      function add(a, b2, d) {
        var cx = (a[0] + b2[0] + d[0]) / 3, cy = (a[1] + b2[1] + d[1]) / 3;
        var dx = cx - bx, dy = cy - by, len = Math.hypot(dx, dy) || 1, sp = W * (1.3 / (len / W * 3 + 0.45)) * (0.7 + Math.random() * 0.6);
        shards.push({ cx: cx, cy: cy, p: [a[0] - cx, a[1] - cy, b2[0] - cx, b2[1] - cy, d[0] - cx, d[1] - cy],
          vx: dx / len * sp, vy: dy / len * sp - H * 0.5, vr: (Math.random() - 0.5) * 7, vt: 2 + Math.random() * 5, delay: len / W * 0.12 });
      }
      for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
        var A = pts[j][i], B = pts[j][i + 1], C = pts[j + 1][i + 1], D = pts[j + 1][i];
        if ((i + j) % 2) { add(A, B, C); add(A, C, D); } else { add(A, B, D); add(B, C, D); }
      }
      cracks = [];
      for (i = 0; i < 11; i++) {
        var ang = i / 11 * 6.283 + Math.random() * 0.4, l = W * (0.08 + Math.random() * 0.16), seg = [bx, by], px = bx, py = by;
        for (var k = 1; k <= 4; k++) { px += Math.cos(ang + (Math.random() - 0.5) * 0.5) * l / 4; py += Math.sin(ang + (Math.random() - 0.5) * 0.5) * l / 4; seg.push(px, py); }
        cracks.push(seg);
      }
      t0 = now();
    }
    s.onSize = function () { paint(); };
    s.onDown = function (x, y) { if (!shards) { if (RM) { fadeIn = 0; shards = []; t0 = now(); } else breakAt(x, y); } };
    s.tick = function (dt, tn) {
      var W = s.cv.width, H = s.cv.height;
      if (!shards) {
        if (!s.used && !RM && tn > nextAuto) { breakAt(0.5 + (Math.random() - 0.5) * 0.3, 0.45 + (Math.random() - 0.5) * 0.2); }
        else {
          fadeIn = Math.min(1, fadeIn + dt * 2.5);
          c.globalAlpha = 1; c.drawImage(back, 0, 0); c.globalAlpha = fadeIn; c.drawImage(front, 0, 0); c.globalAlpha = 1;
          return;
        }
      }
      var t = (tn - t0) / 1000, G = H * 3.4;
      c.globalAlpha = 1; c.drawImage(back, 0, 0);
      var alive = false;
      for (var i = 0; i < shards.length; i++) {
        var q = shards[i], tt = Math.max(0, t - q.delay), a = 1 - clamp((tt - 0.25) / 1.0, 0, 1);
        if (a <= 0) continue;
        alive = true;
        var x = q.cx + q.vx * tt, y = q.cy + q.vy * tt + 0.5 * G * tt * tt;
        c.save();
        c.globalAlpha = a;
        c.translate(x, y); c.rotate(q.vr * tt); c.scale(Math.cos(tt * q.vt) * 0.25 + 0.75, 1);
        c.beginPath(); c.moveTo(q.p[0], q.p[1]); c.lineTo(q.p[2], q.p[3]); c.lineTo(q.p[4], q.p[5]); c.closePath();
        c.save(); c.clip(); c.drawImage(front, -q.cx, -q.cy); c.restore();
        c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 1.2 * DPR; c.stroke();
        c.restore();
      }
      if (t < 0.35) {
        c.save();
        c.globalAlpha = 1 - t / 0.35; c.strokeStyle = "#fff"; c.lineWidth = 1.5 * DPR;
        cracks.forEach(function (sg) { c.beginPath(); c.moveTo(sg[0], sg[1]); for (var k = 2; k < sg.length; k += 2) c.lineTo(sg[k], sg[k + 1]); c.stroke(); });
        if (t < 0.08) { c.globalAlpha = (1 - t / 0.08) * 0.65; c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); }
        c.restore();
      }
      if ((!alive && t > 1.6) || (RM && t > 1.4)) { if (t > 2.6) { shards = null; fadeIn = 0; nextAuto = tn + 5200; } }
    };
    s.still = function () { s.tick(0, 0); };
  };

  /* ---------- 2 · pond ripple ---------- */
  MAKERS.ripple = function (s) {
    var SW = 128, SH = 96, cur = new Float32Array(SW * SH), prev = new Float32Array(SW * SH), bytes = new Uint8Array(SW * SH);
    var img = document.createElement("canvas"), fallback = false, nextRain = 0;
    var g = glInit(s,
      "attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}",
      "precision mediump float;varying vec2 uv;uniform sampler2D im,hm;uniform vec2 px;" +
      "void main(){float l=texture2D(hm,uv-vec2(px.x,0.)).r,r=texture2D(hm,uv+vec2(px.x,0.)).r,u=texture2D(hm,uv-vec2(0.,px.y)).r,d=texture2D(hm,uv+vec2(0.,px.y)).r;" +
      "vec2 gr=vec2(r-l,d-u);vec3 c=texture2D(im,uv+gr*.22).rgb;vec3 n=normalize(vec3(-gr*6.,1.));" +
      "float sp=pow(max(dot(n,normalize(vec3(-.35,-.45,1.))),0.),60.);c+=sp*.55+gr.x*.25;gl_FragColor=vec4(c,1.);}");
    if (!g) { fallback = true; }
    var gl = g && g.gl, tIm, tHm;
    if (gl) {
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var lp = gl.getAttribLocation(g.pr, "p");
      gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
      tIm = texFrom(gl, 0, null); tHm = texFrom(gl, 1, null);
      gl.uniform1i(gl.getUniformLocation(g.pr, "im"), 0);
      gl.uniform1i(gl.getUniformLocation(g.pr, "hm"), 1);
      gl.uniform2f(gl.getUniformLocation(g.pr, "px"), 1 / SW, 1 / SH);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    }
    function paint() {
      var W = Math.round(s.w * DPR), H = Math.round(s.h * DPR);
      img.width = W; img.height = H;
      var c = img.getContext("2d"), gr = c.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, "#0c4a52"); gr.addColorStop(0.6, "#08343d"); gr.addColorStop(1, "#04161d");
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
      for (var i = 0; i < 26; i++) {
        var x = (i * 97 % 100) / 100 * W, y = (i * 53 % 100) / 100 * H, r = W * (0.04 + (i % 5) * 0.02);
        var rg = c.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, "rgba(69,217,210,.18)"); rg.addColorStop(1, "rgba(69,217,210,0)");
        c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      [[0.16, 0.24, 0.09], [0.84, 0.3, 0.07], [0.78, 0.8, 0.1], [0.2, 0.82, 0.06]].forEach(function (p) {
        var x = p[0] * W, y = p[1] * H, r = p[2] * W;
        c.fillStyle = "#1d5f37"; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, 0.1, 6.18); c.closePath(); c.fill(); c.fillStyle = "rgba(120,190,120,.18)"; c.beginPath(); c.arc(x - r * 0.25, y - r * 0.25, r * 0.55, 0, 6.283); c.fill();
        c.strokeStyle = "rgba(255,255,255,.12)"; c.lineWidth = DPR; c.beginPath(); c.arc(x, y, r * 0.7, 0.5, 5.6); c.stroke();
      });
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = "rgba(255,255,255,.75)"; c.font = "600 " + Math.round(H * 0.045) + "px " + FONT;
      if ("letterSpacing" in c) c.letterSpacing = Math.round(H * 0.012) + "px";
      c.fillText("LOGIC VOICE", W / 2, H * 0.32);
      if ("letterSpacing" in c) c.letterSpacing = "0px";
      c.fillStyle = "#f3efe6"; c.font = "italic 400 " + Math.round(H * 0.26) + "px " + SERIF;
      c.fillText("listen.", W / 2, H * 0.52);
      if (gl) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tIm); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); }
    }
    function drop(x, y, r, f) {
      var cx = x * SW, cy = y * SH;
      for (var j = Math.max(1, Math.floor(cy - r)); j < Math.min(SH - 1, cy + r); j++)
        for (var i = Math.max(1, Math.floor(cx - r)); i < Math.min(SW - 1, cx + r); i++) {
          var d = Math.hypot(i - cx, j - cy) / r;
          if (d < 1) cur[j * SW + i] += f * (0.5 + 0.5 * Math.cos(d * Math.PI));
        }
    }
    function step() {
      for (var j = 1; j < SH - 1; j++) for (var i = 1; i < SW - 1; i++) {
        var k = j * SW + i;
        prev[k] = ((cur[k - 1] + cur[k + 1] + cur[k - SW] + cur[k + SW]) * 0.5 - prev[k]) * 0.985;
      }
      var t = prev; prev = cur; cur = t;
    }
    s.onSize = function () {
      if (fallback) { s.cv.width = Math.round(s.w * DPR); s.cv.height = Math.round(s.h * DPR); paint(); s.cv.getContext("2d").drawImage(img, 0, 0); return; }
      glSize(s); paint();
    };
    s.onDown = function (x, y) { drop(x, y, 5, 3.2); };
    s.onMove = function (x, y) {
      var n = Math.max(1, Math.ceil(Math.hypot(x - s.p.px, y - s.p.py) * SW / 3));
      for (var i = 1; i <= n; i++) drop(lerp(s.p.px, x, i / n), lerp(s.p.py, y, i / n), 3, s.p.down ? 1.1 : 0.7);
    };
    s.tick = function (dt, tn) {
      if (fallback) return;
      if (s.idle(1800) && tn > nextRain && !RM) { drop(0.1 + Math.random() * 0.8, 0.1 + Math.random() * 0.8, 3 + Math.random() * 3, 2.4); nextRain = tn + 700 + Math.random() * 900; }
      if (!RM) { step(); step(); }
      for (var k = 0; k < cur.length; k++) { var v = 128 + cur[k] * 38; bytes[k] = v < 0 ? 0 : v > 255 ? 255 : v; }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tHm);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, SW, SH, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    s.still = function () { s.tick(0, 0); };
  };

  /* ---------- 3 · silk page ---------- */
  MAKERS.silk = function (s) {
    var NX = 30, NY = 22, N = NX * NY;
    var X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), PX = new Float32Array(N), PY = new Float32Array(N), PZ = new Float32Array(N);
    var pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), uvs = new Float32Array(N * 2), idx = [], grab = [], restX = 0, restY = 0, x0 = 0, y0 = 0, sw = 0, sh = 0;
    var g = glInit(s,
      "attribute vec3 p;attribute vec3 n;attribute vec2 t;uniform vec2 res;varying vec2 uv;varying vec3 nn;" +
      "void main(){uv=t;nn=n;vec2 q=p.xy/res;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}",
      "precision mediump float;varying vec2 uv;varying vec3 nn;uniform sampler2D im;" +
      "void main(){vec3 n=normalize(nn);vec3 L=normalize(vec3(-.35,-.55,.8));float df=.6+.4*max(dot(n,L),0.);" +
      "vec3 h=normalize(L+vec3(0.,0.,1.));float sp=pow(max(dot(n,h),0.),28.);vec3 c=texture2D(im,uv).rgb*df+sp*.32;gl_FragColor=vec4(c,1.);}");
    if (!g) { s.cv.style.background = "linear-gradient(135deg,#3b2466,#a17ed7)"; return; }
    var gl = g.gl, img = document.createElement("canvas"), tex = texFrom(gl, 0, null);
    var bP = gl.createBuffer(), bN = gl.createBuffer(), bT = gl.createBuffer(), bI = gl.createBuffer();
    var aP = gl.getAttribLocation(g.pr, "p"), aN = gl.getAttribLocation(g.pr, "n"), aT = gl.getAttribLocation(g.pr, "t"), uRes = gl.getUniformLocation(g.pr, "res");
    var i, j;
    for (j = 0; j < NY - 1; j++) for (i = 0; i < NX - 1; i++) { var k = j * NX + i; idx.push(k, k + 1, k + NX, k + 1, k + NX + 1, k + NX); }
    for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) { uvs[(j * NX + i) * 2] = i / (NX - 1); uvs[(j * NX + i) * 2 + 1] = j / (NY - 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, bT); gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.uniform1i(gl.getUniformLocation(g.pr, "im"), 0);
    gl.clearColor(0.043, 0.043, 0.047, 1);
    function paint() {
      var W = 1024, H = Math.round(1024 * sh / sw);
      img.width = W; img.height = H;
      var c = img.getContext("2d"), gr = c.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, "#241544"); gr.addColorStop(0.5, "#6d4aff"); gr.addColorStop(1, "#a17ed7");
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
      c.strokeStyle = "rgba(255,255,255,.05)"; c.lineWidth = 2;
      for (var x = -H; x < W; x += 14) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + H, H); c.stroke(); }
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#f7f4ee";
      c.font = "italic 400 " + Math.round(H * 0.24) + "px " + SERIF; c.fillText("Vikash", W / 2, H * 0.46);
      c.fillStyle = "rgba(247,244,238,.8)"; c.font = "600 " + Math.round(H * 0.045) + "px " + FONT;
      if ("letterSpacing" in c) c.letterSpacing = "6px";
      c.fillText("HANDMADE, LINE BY LINE", W / 2, H * 0.66);
      if ("letterSpacing" in c) c.letterSpacing = "0px";
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    }
    function reset() {
      sw = s.w * 0.86; sh = s.h * 0.86; x0 = s.w * 0.07; y0 = s.h * 0.06;
      restX = sw / (NX - 1); restY = sh / (NY - 1);
      for (var j2 = 0; j2 < NY; j2++) for (var i2 = 0; i2 < NX; i2++) {
        var k2 = j2 * NX + i2;
        X[k2] = PX[k2] = x0 + i2 * restX; Y[k2] = PY[k2] = y0 + j2 * restY; Z[k2] = PZ[k2] = (Math.random() - 0.5) * 0.5;
      }
    }
    function sat(a, b, rest) {
      var dx = X[b] - X[a], dy = Y[b] - Y[a], dz = Z[b] - Z[a], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, f = (d - rest) / d * 0.5;
      var pa = a < NX ? 0 : 1, pb = b < NX ? 0 : 1, wsum = pa + pb;
      if (!wsum) return;
      f *= 2 / wsum;
      if (pa) { X[a] += dx * f * 0.5 * pa; Y[a] += dy * f * 0.5 * pa; Z[a] += dz * f * 0.5 * pa; }
      if (pb) { X[b] -= dx * f * 0.5 * pb; Y[b] -= dy * f * 0.5 * pb; Z[b] -= dz * f * 0.5 * pb; }
    }
    var wind = 0, auto = { on: false, t: 0 };
    s.onSize = function () { glSize(s); reset(); paint(); };
    s.onDown = function (x, y) {
      grab = [];
      var R = Math.max(s.w, s.h) * 0.16, mx = x * s.w, my = y * s.h;
      for (var k2 = NX; k2 < N; k2++) { var d = Math.hypot(X[k2] - mx, Y[k2] - my); if (d < R) grab.push([k2, 1 - d / R, X[k2] - mx, Y[k2] - my]); }
    };
    s.onUp = function () { grab = []; };
    s.tick = function (dt, tn) {
      var t = tn / 1000, G = s.h * 0.9, h = 1 / 60, k2, it;
      if (!RM) {
        wind = s.idle(1500) ? 1 : 0.35;
        for (k2 = NX; k2 < N; k2++) {
          var vx = (X[k2] - PX[k2]) * 0.985, vy = (Y[k2] - PY[k2]) * 0.985, vz = (Z[k2] - PZ[k2]) * 0.985;
          PX[k2] = X[k2]; PY[k2] = Y[k2]; PZ[k2] = Z[k2];
          var row = Math.floor(k2 / NX), col = k2 % NX;
          var bz = Math.sin(t * 1.4 + col * 0.35 + row * 0.18) * 7 * wind * (row / NY), bx = Math.sin(t * 0.9 + row * 0.25) * 2 * wind * (row / NY);
          X[k2] += vx + bx * h * h * 60; Y[k2] += vy + G * h * h; Z[k2] += vz + bz * h * h * 60;
          /* a soft pull back to the hanging shape keeps the sheet wide, like tensioned fabric */
          X[k2] += (x0 + col * restX - X[k2]) * 0.035; Y[k2] += (y0 + row * restY - Y[k2]) * 0.02; Z[k2] *= 0.985;
        }
        /* the cursor brushes the fabric, or grabs it while pressed */
        var mx = s.p.x * s.w, my = s.p.y * s.h, R = Math.max(s.w, s.h) * 0.14;
        if (s.idle(2600)) { mx = s.w * (0.5 + 0.32 * Math.sin(t * 0.55)); my = s.h * (0.55 + 0.18 * Math.sin(t * 1.1)); }
        if (grab.length) {
          grab.forEach(function (q) { var k3 = q[0], w = q[1] * q[1]; X[k3] = lerp(X[k3], mx + q[2], w * 0.6); Y[k3] = lerp(Y[k3], my + q[3], w * 0.6); Z[k3] += w * 1.2; });
        } else if (s.p.inside || s.idle(2600)) {
          for (k2 = NX; k2 < N; k2++) { var d = Math.hypot(X[k2] - mx, Y[k2] - my); if (d < R) { var w2 = 1 - d / R; Z[k2] += w2 * w2 * 0.9; X[k2] += (X[k2] - mx) / (d || 1) * w2 * 0.35; Y[k2] += (Y[k2] - my) / (d || 1) * w2 * 0.35; } }
        }
        for (it = 0; it < 12; it++) {
          for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
            k2 = j * NX + i;
            if (i < NX - 1) sat(k2, k2 + 1, restX);
            if (j < NY - 1) sat(k2, k2 + NX, restY);
          }
        }
      }
      for (k2 = 0; k2 < N; k2++) {
        pos[k2 * 3] = X[k2]; pos[k2 * 3 + 1] = Y[k2]; pos[k2 * 3 + 2] = Z[k2];
        var c0 = k2 % NX, r0 = Math.floor(k2 / NX);
        var l = r0 * NX + Math.max(0, c0 - 1), rr = r0 * NX + Math.min(NX - 1, c0 + 1), u = Math.max(0, r0 - 1) * NX + c0, dn = Math.min(NY - 1, r0 + 1) * NX + c0;
        var ax = X[rr] - X[l], ay = Y[rr] - Y[l], az = Z[rr] - Z[l], bxx = X[dn] - X[u], byy = Y[dn] - Y[u], bzz = Z[dn] - Z[u];
        var nx = ay * bzz - az * byy, ny = az * bxx - ax * bzz, nz = ax * byy - ay * bxx;
        nor[k2 * 3] = -nx; nor[k2 * 3 + 1] = -ny; nor[k2 * 3 + 2] = Math.abs(nz) + 0.0001;
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, s.w, s.h);
      gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bN); gl.bufferData(gl.ARRAY_BUFFER, nor, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(aN); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bT);
      gl.enableVertexAttribArray(aT); gl.vertexAttribPointer(aT, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    };
    s.still = function () { s.tick(0, 0); };
  };

  /* ---------- 4 · flashlight ---------- */
  MAKERS.torch = function (s) {
    var dark = $(".torch-dark", s.el), x = 0.5, y = 0.45;
    s.tick = function (dt, tn) {
      var t = tn / 1000, tx = s.p.x, ty = s.p.y;
      if (s.idle(1800)) { tx = 0.5 + 0.34 * Math.sin(t * 0.7); ty = 0.48 + 0.24 * Math.sin(t * 1.13 + 1); }
      var k = 1 - Math.pow(0.0015, dt);
      x = lerp(x, tx, k); y = lerp(y, ty, k);
      var r = Math.min(s.w, s.h) * (s.w < 520 ? 0.36 : 0.27);
      dark.style.setProperty("--tx", (x * 100).toFixed(2) + "%");
      dark.style.setProperty("--ty", (y * 100).toFixed(2) + "%");
      dark.style.setProperty("--tr", Math.round(r) + "px");
    };
    s.still = function () { dark.style.opacity = "0"; };
  };

  /* ---------- 5 · pour scroll ---------- */
  MAKERS.pour = function (s) {
    var c = s.cv.getContext("2d"), lvl = 0.1, slosh = 0, lastP = -1, bubbles = [];
    for (var i = 0; i < 22; i++) bubbles.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3, v: 0.05 + Math.random() * 0.12 });
    function text(W, H, fill) {
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = "900 " + Math.round(H * 0.3) + "px " + FONT;
      if (fill) { c.fillStyle = "#0d1b3e"; c.fillText("SHIP", W / 2, H * 0.36); c.fillText("IT.", W / 2, H * 0.66); }
      else { c.lineWidth = 2 * DPR; c.strokeStyle = "#f3efe6"; c.strokeText("SHIP", W / 2, H * 0.36); c.strokeText("IT.", W / 2, H * 0.66); }
    }
    function surface(W, H, t) {
      var top = H * (1 - lvl), a = H * 0.022 * (0.5 + slosh);
      c.beginPath(); c.moveTo(0, H);
      for (var x = 0; x <= W; x += 6 * DPR) c.lineTo(x, top + Math.sin(x / W * 9 + t * 2.2) * a + Math.sin(x / W * 4.3 - t * 1.4) * a * 0.8);
      c.lineTo(W, H); c.closePath();
    }
    s.onDown = function () { slosh = Math.min(2.4, slosh + 1.2); };
    s.tick = function (dt, tn) {
      var W = s.cv.width, H = s.cv.height, t = tn / 1000, p = s.scrollP();
      var target = RM ? 0.5 : clamp((p - 0.18) / 0.6, 0.06, 0.96);
      if (lastP >= 0) slosh = Math.min(2.4, slosh + Math.abs(p - lastP) * 30);
      lastP = p;
      slosh *= Math.pow(0.25, dt);
      lvl = lerp(lvl, target, 1 - Math.pow(0.02, dt));
      c.fillStyle = "#0b0b0c"; c.fillRect(0, 0, W, H);
      text(W, H, false);
      c.save(); surface(W, H, t);
      var gr = c.createLinearGradient(0, H * (1 - lvl), 0, H);
      gr.addColorStop(0, "#45d9d2"); gr.addColorStop(1, "#0b94de");
      c.fillStyle = gr; c.fill(); c.clip();
      text(W, H, true);
      c.fillStyle = "rgba(255,255,255,.55)";
      bubbles.forEach(function (b) {
        if (!RM) { b.y -= b.v * dt; if (b.y < 0) { b.y = 1; b.x = Math.random(); } }
        var by = H - b.y * H * lvl;
        c.beginPath(); c.arc(b.x * W, by, b.r * DPR, 0, 6.283); c.fill();
      });
      c.restore();
      c.fillStyle = "#f6c532"; c.font = "700 " + Math.round(13 * DPR) + "px " + FONT; c.textAlign = "left"; c.textBaseline = "top";
      c.fillText(Math.round(lvl * 100) + "% shipped", 14 * DPR, 14 * DPR);
    };
    s.still = function () { s.tick(0, 0); };
  };

  /* ---------- 6 · photo trail ---------- */
  MAKERS.trail = function (s) {
    var imgs = $$("img", s.el), live = [], at = 0, lx = -1, ly = -1, z = 1;
    imgs.forEach(function (im) { if (im.decode) im.decode().catch(function () {}); });
    function place(x, y) {
      var im = imgs[at % imgs.length]; at++;
      live = live.filter(function (q) { return q.im !== im; });
      live.push({ im: im, x: x, y: y, r: (Math.random() - 0.5) * 16, t0: now() });
      im.style.zIndex = String(++z);
      if (live.length > 8) live.shift();
    }
    function feed(x, y) {
      var px = x * s.w, py = y * s.h, gap = Math.max(60, s.w * 0.14);
      if (lx < 0 || Math.hypot(px - lx, py - ly) > gap) { place(px, py); lx = px; ly = py; }
    }
    s.onMove = function (x, y) { feed(x, y); };
    s.onDown = function (x, y) { feed(x, y); };
    s.tick = function (dt, tn) {
      if (s.idle(1500)) { var t = tn / 1000; feed(0.5 + 0.36 * Math.sin(t * 1.1), 0.5 + 0.28 * Math.sin(t * 2.2)); }
      var iw = imgs[0].offsetWidth, ih = imgs[0].offsetHeight;
      imgs.forEach(function (im) { im._on = false; });
      live = live.filter(function (q) {
        var a = (tn - q.t0) / 1000, sc, op;
        if (a < 0.18) { sc = 0.6 + 0.4 * ease(a / 0.18); op = 1; }
        else if (a < 0.6) { sc = 1; op = 1; }
        else { var f = (a - 0.6) / 0.5; sc = 1 - 0.4 * ease(f); op = 1 - ease(f); }
        if (op <= 0) { q.im.style.opacity = "0"; return false; }
        q.im._on = true;
        q.im.style.opacity = op.toFixed(3);
        q.im.style.transform = "translate3d(" + (q.x - iw / 2).toFixed(1) + "px," + (q.y - ih / 2).toFixed(1) + "px,0) rotate(" + q.r.toFixed(1) + "deg) scale(" + sc.toFixed(3) + ")";
        return true;
      });
    };
    s.still = function () {
      [[0.22, 0.3, -6], [0.5, 0.55, 4], [0.78, 0.32, -3]].forEach(function (q, i) {
        var im = imgs[i]; im.style.opacity = "1";
        im.style.transform = "translate3d(" + (q[0] * s.w - im.offsetWidth / 2) + "px," + (q[1] * s.h - im.offsetHeight / 2) + "px,0) rotate(" + q[2] + "deg)";
      });
    };
  };

  /* ---------- 7 · sunset scroll ---------- */
  MAKERS.sunset = function (s) {
    var c = s.cv.getContext("2d"), stars = [], wins = [], i;
    for (i = 0; i < 70; i++) stars.push([Math.random(), Math.random() * 0.55, Math.random() * 6.283, 0.6 + Math.random() * 1.2]);
    var TOWN = [[0.06, 0.035, 0.07], [0.1, 0.025, 0.11], [0.13, 0.04, 0.06], [0.18, 0.03, 0.14], [0.215, 0.045, 0.08], [0.265, 0.028, 0.1], [0.3, 0.038, 0.05]];
    var SKY = [[[90, 169, 230], [191, 227, 245]], [[246, 160, 77], [255, 217, 160]], [[150, 46, 40], [240, 112, 50]], [[6, 11, 30], [27, 35, 80]]];
    function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
    function rgb(v, a) { return "rgba(" + (v[0] | 0) + "," + (v[1] | 0) + "," + (v[2] | 0) + "," + (a == null ? 1 : a) + ")"; }
    function sky(p) { var f = p * 3, k = Math.min(2, Math.floor(f)), t = ease(f - k); return [mix(SKY[k][0], SKY[k + 1][0], t), mix(SKY[k][1], SKY[k + 1][1], t)]; }
    function hill(W, H, base, amp, fr, ph, col) {
      c.beginPath(); c.moveTo(0, H);
      for (var x = 0; x <= W; x += 8 * DPR) c.lineTo(x, H * base - (Math.sin(x / W * fr + ph) * 0.6 + Math.sin(x / W * fr * 2.3 + ph * 1.7) * 0.4) * H * amp);
      c.lineTo(W, H); c.closePath(); c.fillStyle = col; c.fill();
    }
    s.tick = function (dt, tn) {
      var W = s.cv.width, H = s.cv.height, t = tn / 1000;
      var p = RM ? 0.42 : clamp((s.scrollP() - 0.12) / 0.7, 0, 1), sk = sky(p);
      var g = c.createLinearGradient(0, 0, 0, H * 0.75);
      g.addColorStop(0, rgb(sk[0])); g.addColorStop(1, rgb(sk[1]));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      var night = ease((p - 0.66) / 0.3);
      stars.forEach(function (st) { var a = night * (0.55 + 0.45 * Math.sin(t * st[3] * 2 + st[2])); if (a > 0.02) { c.fillStyle = "rgba(255,255,255," + a.toFixed(3) + ")"; c.fillRect(st[0] * W, st[1] * H, 1.6 * DPR, 1.6 * DPR); } });
      var sy = lerp(0.2, 0.9, ease(p / 0.8)) * H, sr = H * 0.1, sc = mix([255, 246, 208], [255, 80, 40], ease(p / 0.7));
      var glow = c.createRadialGradient(W * 0.62, sy, 0, W * 0.62, sy, sr * 4);
      glow.addColorStop(0, rgb(sc, 0.45 * (1 - night))); glow.addColorStop(1, rgb(sc, 0));
      c.fillStyle = glow; c.fillRect(0, 0, W, H);
      c.fillStyle = rgb(sc, 1 - night); c.beginPath(); c.arc(W * 0.62, sy, sr, 0, 6.283); c.fill();
      var dk = ease(p);
      hill(W, H, 0.66, 0.1, 5, 0.4, rgb(mix([96, 130, 160], [24, 30, 58], dk)));
      hill(W, H, 0.74, 0.08, 7, 2.1, rgb(mix([62, 98, 90], [14, 18, 38], dk)));
      hill(W, H, 0.84, 0.05, 4, 4.2, rgb(mix([34, 62, 52], [8, 10, 22], dk)));
      /* a small town on the front hill: windows switch on after sunset */
      var on = ease((p - 0.55) / 0.35);
      var on = ease((p - 0.55) / 0.35), bcol = rgb(mix([40, 50, 48], [6, 8, 16], dk));
      TOWN.forEach(function (bd, k) {
        var bx = W * bd[0], bw = W * bd[1], bh = H * bd[2], by = H * 0.835 - bh;
        c.fillStyle = bcol; c.fillRect(bx, by, bw, bh + H * 0.2);
        for (var wy = 0; wy < 3; wy++) for (var wx = 0; wx < 2; wx++) {
          var lit = ((k * 7 + wy * 3 + wx * 5) % 10) / 10;
          if (lit < on && by + bh * (0.22 + wy * 0.26) < H * 0.84) { c.fillStyle = "rgba(255,200,90,.95)"; c.fillRect(bx + bw * (0.22 + wx * 0.38), by + bh * (0.18 + wy * 0.26), bw * 0.18, bh * 0.1); }
        }
      });
      var light = night > 0.4;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = light ? "#f3efe6" : "#13213d";
      c.font = "italic 400 " + Math.round(H * 0.13) + "px " + SERIF; c.fillText("Coimbatore", W / 2, H * 0.3);
      c.font = "600 " + Math.round(H * 0.04) + "px " + FONT;
      c.fillStyle = light ? "rgba(243,239,230,.8)" : "rgba(19,33,61,.75)";
      c.fillText(p < 0.66 ? "Where the Western Ghats meet the city" : "Good night from Kovai", W / 2, H * 0.42);
    };
    s.still = function () { s.tick(0, 0); };
  };

  /* ---------- 8 · follow text ---------- */
  MAKERS.follow = function (s) {
    var ls = $$(".follow-word span", s.el).map(function (el) { return { el: el, x: 0, y: 0, rx: 0, ry: 0 }; });
    s.onSize = function () {
      var r = s.el.getBoundingClientRect();
      ls.forEach(function (l) { var b = l.el.getBoundingClientRect(); l.x = (b.left + b.width / 2 - r.left) / r.width; l.y = (b.top + b.height / 2 - r.top) / r.height; });
    };
    s.tick = function (dt, tn) {
      var t = tn / 1000, tx = s.p.x, ty = s.p.y, k = 1 - Math.pow(0.004, dt);
      if (s.idle(1800)) { tx = 0.5 + 0.45 * Math.sin(t * 0.8); ty = 0.5 + 0.4 * Math.sin(t * 1.3); }
      ls.forEach(function (l) {
        var dx = (tx - l.x) * s.w, dy = (ty - l.y) * s.h, d = Math.hypot(dx, dy), near = 0.55 + 0.45 * clamp(1 - d / Math.max(s.w, s.h), 0, 1);
        var ry = clamp(dx / s.w * 80, -35, 35) * near, rx = clamp(-dy / s.h * 60, -25, 25) * near;
        l.ry = lerp(l.ry, ry, k); l.rx = lerp(l.rx, rx, k);
        l.el.style.transform = "rotateX(" + l.rx.toFixed(2) + "deg) rotateY(" + l.ry.toFixed(2) + "deg)";
      });
    };
    s.still = function () {};
  };

  /* ---------- 9 · book flip ---------- */
  MAKERS.book = function (s) {
    var leaves = $$(".leaf", s.el), turned = 0, MAX = 2, nextAuto = now() + 2600, swipe = null;
    function show() {
      leaves.forEach(function (l, i) {
        var on = i < turned;
        l.classList.toggle("turned", on);
        l.style.zIndex = String(on ? 10 + i : 5 - i);
      });
    }
    function turn(d) {
      if (d > 0) turned = turned >= MAX ? 0 : turned + 1;
      else turned = turned <= 0 ? 0 : turned - 1;
      show();
    }
    leaves.sort(function (a, b) { return a.classList.contains("l1") ? -1 : b.classList.contains("l1") ? 1 : a.classList.contains("l2") ? -1 : 1; });
    show();
    s.onDown = function (x) { swipe = x; };
    s.onUp = function () {
      if (swipe == null) return;
      var dx = s.p.x - swipe;
      if (Math.abs(dx) > 0.08) turn(dx < 0 ? 1 : -1); else turn(swipe > 0.5 ? 1 : -1);
      swipe = null; nextAuto = now() + 5000;
    };
    s.tick = function (dt, tn) { if (!RM && s.idle(4000) && tn > nextAuto) { turn(1); nextAuto = tn + 2400; } };
    s.still = function () {};
  };

  /* ---------- 10 · liquid glass ---------- */
  MAKERS.glass = function (s) {
    var feed = $(".gf-in", s.el), bar = $(".glass-bar", s.el), pill = $(".glass-pill", s.el), tabs = $$(".glass-bar span", s.el);
    var off = 0, vel = 0, loopH = 0, cur = 0, nextPill = now() + 2200, drag = null, bx = 0, by = 0, bvx = 0, bvy = 0;
    if (window.chrome && window.CSS && CSS.supports && CSS.supports("backdrop-filter", "blur(1px)")) bar.classList.add("svgok");
    feed.innerHTML += feed.innerHTML;
    function setPill(i) {
      cur = i;
      var t = tabs[i];
      pill.style.width = t.offsetWidth + "px";
      pill.style.transform = "translateX(" + (t.offsetLeft - 6) + "px)";
    }
    tabs.forEach(function (t, i) { t.addEventListener("click", function () { setPill(i); nextPill = now() + 6000; }); });
    s.onSize = function () { loopH = feed.scrollHeight / 2; setPill(cur); };
    s.onDown = function (x, y, e) {
      drag = { onBar: bar.contains(e.target), x: x, y: y, off: off };
    };
    s.onMove = function (x, y) {
      if (!drag) return;
      if (drag.onBar) { bx = (x - drag.x) * s.w; by = (y - drag.y) * s.h; }
      else { var n = drag.off - (y - drag.y) * s.h; vel = (n - off) * 60; off = n; }
    };
    s.onUp = function () { drag = null; };
    s.tick = function (dt, tn) {
      if (!drag || drag.onBar) {
        vel = lerp(vel, RM ? 0 : 46, 1 - Math.pow(0.2, dt));
        off += vel * dt;
      }
      if (loopH) { off = ((off % loopH) + loopH) % loopH; }
      feed.style.transform = "translate3d(0," + (-off).toFixed(1) + "px,0)";
      if (!drag || !drag.onBar) {
        /* the bar springs back to its place */
        bvx = (bvx - bx * 180 * dt) * Math.pow(0.02, dt); bvy = (bvy - by * 180 * dt) * Math.pow(0.02, dt);
        bx += bvx * dt; by += bvy * dt;
      }
      bar.style.transform = "translate(calc(-50% + " + bx.toFixed(1) + "px)," + by.toFixed(1) + "px)";
      if (!RM && s.idle(3000) && tn > nextPill) { setPill((cur + 1) % tabs.length); nextPill = tn + 2200; }
    };
    s.still = function () { setPill(0); };
  };

  /* ---------- run only what is on screen ---------- */
  var stages = [];
  $$("[data-demo]").forEach(function (el) {
    var mk = MAKERS[el.getAttribute("data-demo")];
    if (!mk) return;
    var s = new Stage(el);
    try { mk(s); s.size(); } catch (e) { return; }
    stages.push(s);
  });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { stages.forEach(function (s) { if (s.el === e.target) { s.vis = e.isIntersecting; if (RM && s.vis && s.still) s.still(); } }); });
    }, { rootMargin: "80px 0px" });
    stages.forEach(function (s) { io.observe(s.el); });
  } else stages.forEach(function (s) { s.vis = true; });

  var last = 0, rz = 0, lastW = window.innerWidth;
  function loop(tn) {
    requestAnimationFrame(loop);
    var dt = last ? clamp((tn - last) / 1000, 0.001, 0.05) : 0.016;
    last = tn;
    if (RM) return;
    for (var i = 0; i < stages.length; i++) if (stages[i].vis && stages[i].tick) stages[i].tick(dt, tn);
  }
  requestAnimationFrame(loop);
  if (RM) {
    window.addEventListener("scroll", function () { stages.forEach(function (s) { if (s.vis && s.still && (s.cv)) s.still(); }); }, { passive: true });
  }
  window.addEventListener("resize", function () {
    if (window.innerWidth === lastW && !window.matchMedia("(pointer: fine)").matches) return;
    lastW = window.innerWidth;
    clearTimeout(rz);
    rz = setTimeout(function () { stages.forEach(function (s) { s.size(); if (RM && s.still) s.still(); }); }, 120);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { stages.forEach(function (s) { s.size(); }); });
  document.addEventListener("visibilitychange", function () { last = 0; });
})();
