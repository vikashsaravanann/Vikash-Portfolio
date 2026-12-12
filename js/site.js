/* Vikash Saravanan · portfolio engine
   Plain JavaScript. One requestAnimationFrame loop drives everything that moves with the scroll. */
(function () {
  "use strict";
  var d = document, win = window, root = d.documentElement;
  var reduce = win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePtr = win.matchMedia && win.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var stkMq = win.matchMedia ? win.matchMedia("(max-aspect-ratio: 1/1)") : null;
  var stk = !!(stkMq && stkMq.matches);
  document.documentElement.classList.toggle("stk", stk);
  var small = Math.min(screen.width, screen.height) < 700;
  function $(s, el) { return (el || d).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || d).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clock() { return win.performance && performance.now ? performance.now() : Date.now(); }
  /* the story is told from the top: a reload starts at the opening, unless the link points somewhere */
  if ("scrollRestoration" in history && !win.location.hash) { history.scrollRestoration = "manual"; win.scrollTo(0, 0); }

  /* ---------- phones: lock screen-height units so the page never jumps when the address bar moves ---------- */
  var lockW = 0, lockH = 0;
  function lockView() {
    if (finePtr) return false;
    var w = win.innerWidth, h = win.innerHeight;
    if (w === lockW && Math.abs(h - lockH) < 160) return false;
    lockW = w; lockH = h;
    root.style.setProperty("--v", (h / 100).toFixed(2) + "px");
    root.style.setProperty("--u", (h / 100).toFixed(2) + "px");
    root.style.setProperty("--fixh", Math.round(h * 1.12) + "px");
    return true;
  }
  lockView();

  /* ---------- split headings into words that can rise one by one ---------- */
  function split(el) {
    var i = 0;
    function walk(node, into) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { into.appendChild(d.createTextNode(" ")); return; }
            var w = d.createElement("span"), wi = d.createElement("span");
            w.className = "w"; wi.className = "wi"; wi.style.setProperty("--i", i++);
            wi.textContent = part; w.appendChild(wi); into.appendChild(w);
          });
        } else if (n.nodeType === 1) {
          var c = n.cloneNode(false); into.appendChild(c); walk(n, c);
        }
      });
    }
    var frag = d.createDocumentFragment();
    walk(el, frag);
    el.textContent = "";
    el.appendChild(frag);
    el.style.setProperty("--n", i);
  }
  $$("[data-split]").forEach(split);

  /* ---------- elements ---------- */
  var hero = $(".hero"), heroSticky = $(".hero .sticky"), fig = $(".hero-fig"), figImg = $(".hero-me"), figX = $(".hero-x");
  var openEl = $("[data-open]"), sigEl = $(".open .sig"), say = $("[data-say]"), sayText = $(".say-text");
  var film = $("[data-film]"), expo = $("[data-expo]"), outro = $("[data-outro]"), outroMe = $(".outro-me");
  var bar = $(".prog i"), cursor = $(".cursor"), rail = $$(".rail li"), tn = $("#tn"), dnEl = $("#dn");
  var dks = $$(".deck .dk");
  if (expo) expo.style.setProperty("--dn", dks.length);
  var sc = $$(".scene").map(function (el) {
    return {
      el: el, cards: $(".cards", el), world: el.getAttribute("data-world") || "",
      meds: $$(".med", el), chat: $$(".chat li", el), flow: $$(".flow li", el),
      towns: $$(".map .town", el), routes: $$(".map .routes path", el), todos: $$(".todo li", el),
      counts: $$("[data-count]", el), vids: $$("video", el),
      step: -1, o: -1, on: false, t0: 0, ax: 0, ay: 0, ar: 100, fxa: 0.85
    };
  });
  var NS = sc.length;
  if (film) film.style.setProperty("--n", NS);

  /* concept cards: flip on tap, and flip by themselves as the scene plays */
  function medSet(m) { m.classList.toggle("flip", !!m._auto !== !!m._user); }
  $$(".med").forEach(function (m) {
    m.addEventListener("click", function () { m._user = !m._user; medSet(m); });
  });

  /* ---------- the signature: a pen that draws piece by piece ---------- */
  function sigMaker(el) {
    var pieces = el ? $$("path", el) : [], at = [], tot = 0, cur = -1;
    pieces.forEach(function (p) {
      var len = 8;
      try { len = p.getTotalLength() || 8; } catch (e) { len = 8; }
      if (tot > 0 && p.getAttribute("class") === "pu") tot += 110; /* the pen lifts */
      tot += len;
      at.push(tot);
      p.removeAttribute("class");
    });
    function draw(q) {
      var lim = q * tot, n = cur < 0 ? 0 : cur, i;
      while (n < at.length && at[n] <= lim) n++;
      while (n > 0 && at[n - 1] > lim) n--;
      if (q >= 0.999) n = at.length;
      if (n === cur) return;
      var from = cur < 0 ? 0 : Math.min(n, cur), to = cur < 0 ? at.length : Math.max(n, cur);
      for (i = from; i < to; i++) {
        if (i < n) pieces[i].setAttribute("class", "on");
        else pieces[i].removeAttribute("class");
      }
      cur = n;
    }
    return { n: at.length, draw: draw };
  }

  /* ---------- opening: the signature is written, then the page opens ---------- */
  var readyAt = 0;
  (function () {
    var pen = sigMaker($(".lsig")), done = false, t0 = clock(), WRITE = 2300, HOLD = 420;
    var written = false, ready = false;
    function finish() {
      if (done) return;
      done = true;
      pen.draw(1);
      root.classList.add("ready");
      readyAt = clock();
      win.setTimeout(function () { var ld = $(".loader"); if (ld && ld.parentNode) ld.parentNode.removeChild(ld); }, 2200);
    }
    function gate() { if (written && ready) win.setTimeout(finish, HOLD); }
    function isReady() { if (ready) return; ready = true; gate(); }
    if (reduce || !pen.n) { pen.draw(1); written = true; HOLD = 700; }
    else {
      pen.draw(0);
      (function write() {
        var q = clamp((clock() - t0) / WRITE, 0, 1);
        pen.draw(ease(q) * 0.15 + q * 0.85);
        if (q < 1) win.requestAnimationFrame(write);
        else { written = true; gate(); }
      })();
    }
    if (d.readyState === "complete") isReady();
    else win.addEventListener("load", isReady);
    win.setTimeout(function () { written = true; isReady(); }, 4200);
  })();

  /* ---------- menu ---------- */
  (function () {
    var btn = $(".menu-btn"), menu = $("#menu");
    if (!btn || !menu) return;
    function set(open) {
      root.classList.toggle("menu-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.firstElementChild.textContent = open ? "Close" : "Menu";
    }
    btn.addEventListener("click", function () { set(!root.classList.contains("menu-open")); });
    $$("a", menu).forEach(function (a) { a.addEventListener("click", function () { set(false); }); });
    d.addEventListener("keydown", function (e) { if (e.key === "Escape") set(false); });
  })();

  /* ---------- reveal on view, and videos that only play when seen ---------- */
  if ("IntersectionObserver" in win) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    $$("[data-in]").forEach(function (el) { io.observe(el); });
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (v.closest(".scene")) return; /* scene videos follow their scene */
        if (e.isIntersecting && !reduce) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      });
    }, { rootMargin: "120px 0px" });
    $$("video[data-play]").forEach(function (v) { vio.observe(v); });
  } else {
    $$("[data-in]").forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- moving text ---------- */
  var mqs = $$("[data-mq]").map(function (el) {
    var t = $(".mq-t", el);
    var m = { el: el, t: t, html: t.innerHTML, w: 0, x: 0, vis: true, sp: Number(el.getAttribute("data-speed")) || 40, dir: Number(el.getAttribute("data-dir")) || 1 };
    if ("IntersectionObserver" in win) {
      new IntersectionObserver(function (es) { m.vis = es[0].isIntersecting; }, { rootMargin: "60px 0px" }).observe(el);
    }
    return m;
  });
  function mqLayout(m) {
    m.t.innerHTML = m.html;
    var one = m.t.scrollWidth;
    if (!one) return;
    var per = m.t.children.length, need = Math.ceil((win.innerWidth * 2) / one) + 1, h = "";
    for (var i = 0; i < need; i++) h += m.html;
    m.t.innerHTML = h;
    /* screen readers hear the list once, not every copy */
    Array.prototype.forEach.call(m.t.children, function (s, k) { if (k >= per) s.setAttribute("aria-hidden", "true"); });
    m.w = one;
  }

  /* ---------- particles: a sculpture of points that changes shape with each chapter ---------- */
  var fx = (function () {
    var cv = $("#fx");
    if (!cv || $(".bare")) return null;
    var gl = null;
    try { gl = cv.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true }); } catch (e) { gl = null; }
    if (!gl) { cv.style.display = "none"; return null; }
    var N = small ? 2400 : 3600, seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function gauss() { return (rnd() + rnd() + rnd() - 1.5) / 1.5; }
    function make(fn) {
      var a = new Float32Array(N * 3);
      for (var i = 0; i < N; i++) { var p = fn(i, i / N); a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; }
      return a;
    }
    function onSeg(ax, ay, az, bx, by, bz, j) {
      var t = rnd();
      return [lerp(ax, bx, t) + gauss() * j, lerp(ay, by, t) + gauss() * j, lerp(az, bz, t) + gauss() * j];
    }
    /* 0 · a calm sphere */
    var sphere = make(function (i, u) {
      var y = 1 - 2 * u, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      var k = i % 5 === 0 ? 0.55 + rnd() * 0.4 : 1;
      return [Math.cos(th) * r * k, y * k, Math.sin(th) * r * k];
    });
    /* 1 · a neural network: four layers and the links between them */
    var layers = [4, 6, 6, 3], nodes = [];
    layers.forEach(function (n, L) {
      for (var j = 0; j < n; j++) nodes.push([-0.9 + L * 0.6, (j - (n - 1) / 2) * 0.3, (rnd() - 0.5) * 0.3, L]);
    });
    var links = [];
    nodes.forEach(function (a, ia) { nodes.forEach(function (b, ib) { if (b[3] === a[3] + 1) links.push([ia, ib]); }); });
    var net = make(function (i) {
      if (i % 3 === 0) { var n = nodes[i % nodes.length], r = 0.05 * Math.cbrt(rnd()), t = rnd() * 6.283, p = Math.acos(2 * rnd() - 1);
        return [n[0] + r * Math.sin(p) * Math.cos(t), n[1] + r * Math.cos(p), n[2] + r * Math.sin(p) * Math.sin(t)]; }
      var l = links[i % links.length], A = nodes[l[0]], B = nodes[l[1]];
      return onSeg(A[0], A[1], A[2], B[0], B[1], B[2], 0.006);
    });
    /* 2 · a voice: rings of a waveform, like a call being listened to */
    var voice = make(function (i, u) {
      var x = (rnd() * 2 - 1), ring = i % 7, env = Math.exp(-x * x * 2.2);
      var y = Math.sin(x * 14 + ring * 0.9) * 0.42 * env * (1 - ring * 0.1);
      return [x * 1.05, y + gauss() * 0.01, (ring - 3) * 0.09 + gauss() * 0.01];
    });
    /* 3 · a brain: two folded lobes */
    var brain = make(function (i) {
      var side = i % 2 ? 1 : -1, t = rnd() * 6.283, p = Math.acos(2 * rnd() - 1);
      var fold = 1 + 0.08 * Math.sin(7 * t + 5 * p) + 0.05 * Math.sin(13 * p);
      var x = Math.sin(p) * Math.cos(t) * 0.48 * fold, y = Math.cos(p) * 0.62 * fold, z = Math.sin(p) * Math.sin(t) * 0.8 * fold;
      return [x + side * 0.5, y, z];
    });
    /* 4 · agents: a graph of connected nodes */
    var gn = [];
    for (var q = 0; q < 14; q++) { var yy = 1 - 2 * (q + 0.5) / 14, rr = Math.sqrt(1 - yy * yy), th = q * 2.4; gn.push([Math.cos(th) * rr * 0.9, yy * 0.9, Math.sin(th) * rr * 0.9]); }
    var ge = [];
    gn.forEach(function (a, ia) {
      var dd = gn.map(function (b, ib) { return [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), ib]; }).sort(function (x, y) { return x[0] - y[0]; });
      for (var k = 1; k <= 3; k++) ge.push([ia, dd[k][1]]);
    });
    var graph = make(function (i) {
      if (i % 4 === 0) { var n = gn[i % gn.length], r = 0.07 * Math.cbrt(rnd()), t = rnd() * 6.283, p = Math.acos(2 * rnd() - 1);
        return [n[0] + r * Math.sin(p) * Math.cos(t), n[1] + r * Math.cos(p), n[2] + r * Math.sin(p) * Math.sin(t)]; }
      var e = ge[i % ge.length], A = gn[e[0]], B = gn[e[1]];
      return onSeg(A[0], A[1], A[2], B[0], B[1], B[2], 0.008);
    });
    /* 5 · the circle: a torus of people around one centre */
    var circle = make(function (i) {
      var t = rnd() * 6.283, p = rnd() * 6.283, R = 0.72, r = 0.2 + 0.03 * Math.sin(t * 6);
      return [(R + r * Math.cos(p)) * Math.cos(t), r * Math.sin(p), (R + r * Math.cos(p)) * Math.sin(t)];
    });
    /* 6 · a halo behind me at the end */
    var halo = make(function (i) {
      var t = rnd() * 6.283, r = 0.9 + gauss() * 0.05;
      return [Math.cos(t) * r, Math.sin(t) * r, gauss() * 0.06];
    });
    var shapes = [sphere, net, voice, brain, graph, circle, halo];
    var seeds = new Float32Array(N);
    for (var s = 0; s < N; s++) seeds[s] = rnd();

    var VS = "attribute vec3 a;attribute vec3 b;attribute float r;uniform float t,tm,ry,rx,sc,asp,ps,bu;uniform vec2 off;varying float v;" +
      "void main(){float k=smoothstep(0.,1.,clamp(t*1.25-r*.25,0.,1.));vec3 p=mix(a,b,k);" +
      "p+=normalize(p+vec3(.0001))*bu*(.35+r*.9);" +
      "p+=.012*vec3(sin(tm*1.1+r*40.),cos(tm*.9+r*31.),sin(tm*.7+r*23.));" +
      "float cy=cos(ry),sy=sin(ry);p=vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z);" +
      "float cx=cos(rx),sx=sin(rx);p=vec3(p.x,cx*p.y-sx*p.z,sx*p.y+cx*p.z);" +
      "float q=2.6/(2.6-p.z);gl_Position=vec4(p.x*sc*q/asp+off.x,p.y*sc*q+off.y,0.,1.);" +
      "gl_PointSize=ps*q*(.55+r*.9);v=clamp(.35+p.z*.5,.15,1.);}";
    var FS = "precision mediump float;uniform vec3 col;uniform float al;varying float v;" +
      "void main(){vec2 c=gl_PointCoord-.5;float d=length(c);if(d>.5)discard;float s=smoothstep(.5,0.,d);" +
      "vec3 cc=mix(col,vec3(1.),pow(s,6.)*.7);float a=s*al*v;gl_FragColor=vec4(cc*a,a);}";
    function sh(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.style.display = "none"; return null; }
    gl.useProgram(pr);
    var U = {};
    ["t", "tm", "ry", "rx", "sc", "asp", "ps", "al", "bu", "col", "off"].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    var la = gl.getAttribLocation(pr, "a"), lb = gl.getAttribLocation(pr, "b"), lr = gl.getAttribLocation(pr, "r");
    var bA = gl.createBuffer(), bB = gl.createBuffer(), bR = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bR);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(lr);
    gl.vertexAttribPointer(lr, 1, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 0);
    var pair = -1, cw = 1, ch = 1, dpr = 1, cleared = false;
    function setPair(i) {
      pair = i;
      gl.bindBuffer(gl.ARRAY_BUFFER, bA);
      gl.bufferData(gl.ARRAY_BUFFER, shapes[i], gl.STATIC_DRAW);
      gl.enableVertexAttribArray(la);
      gl.vertexAttribPointer(la, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bB);
      gl.bufferData(gl.ARRAY_BUFFER, shapes[Math.min(i + 1, shapes.length - 1)], gl.STATIC_DRAW);
      gl.enableVertexAttribArray(lb);
      gl.vertexAttribPointer(lb, 3, gl.FLOAT, false, 0, 0);
    }
    return {
      count: shapes.length,
      resize: function () {
        dpr = Math.min(win.devicePixelRatio || 1, small ? 1.75 : 2);
        cw = cv.clientWidth || win.innerWidth;
        ch = cv.clientHeight || win.innerHeight;
        var bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
        if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
        gl.viewport(0, 0, cv.width, cv.height);
      },
      clear: function () { if (cleared) return; gl.clear(gl.COLOR_BUFFER_BIT); cleared = true; },
      draw: function (o) {
        var g = clamp(o.g, 0, shapes.length - 1);
        var i = Math.min(Math.floor(g), shapes.length - 2), t = g - i;
        if (i !== pair) setPair(i);
        cleared = false;
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(U.t, t);
        gl.uniform1f(U.tm, o.time);
        gl.uniform1f(U.ry, Math.sin(o.time * 0.25) * 0.5 + (g - Math.round(g)) * 3.2 + o.ry);
        gl.uniform1f(U.rx, o.rx);
        gl.uniform1f(U.sc, o.rad / (ch / 2));
        gl.uniform1f(U.asp, cw / ch);
        gl.uniform1f(U.ps, (small ? 2.7 : 3.0) * dpr);
        gl.uniform1f(U.al, o.alpha);
        gl.uniform1f(U.bu, o.burst);
        gl.uniform3f(U.col, o.col[0], o.col[1], o.col[2]);
        gl.uniform2f(U.off, (o.ax / cw) * 2 - 1, 1 - (o.ay / ch) * 2);
        gl.drawArrays(gl.POINTS, 0, N);
      }
    };
  })();
  var COLS = { "": [0.97, 0.78, 0.22], found: [0.26, 0.9, 0.63], shield: [1, 0.36, 0.2], lit: [0.27, 0.85, 0.82], ai: [0.36, 0.61, 1], csc: [1, 0.64, 0.18] };
  var col = COLS[""].slice(), colT = COLS[""], world = "";

  /* ---------- what I'm made of: a gold drawing of my four worlds, seen through a soft moving lens ---------- */
  var made = (function () {
    if (!fig || !figX || !figImg) return null;
    var ctx = null, alt = null, mk = d.createElement("canvas"), mk2 = d.createElement("canvas"), mkx = null, mk2x = null;
    var w = 0, h = 0, pw = 0, ph = 0, builtW = 0, MW = 0, MH = 0, heat = 0, shown = false, pinned = false;
    try { ctx = figX.getContext("2d"); mkx = mk.getContext("2d", { willReadFrequently: true }); mk2x = mk2.getContext("2d"); } catch (e) { ctx = null; }
    if (!ctx || !mkx || !mk2x) { figX.style.display = "none"; return null; }
    var GOLD = "#f6c532", IW = 1100;
    function line(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); }
    function dot(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); if (fill) c.fill(); else c.stroke(); }
    function word(c, t, x, y, size) {
      c.font = "700 " + size + "px Mona, system-ui, sans-serif";
      c.textBaseline = "middle"; c.textAlign = "center";
      if ("letterSpacing" in c) c.letterSpacing = "5px";
      c.fillText(t, x, y);
    }
    /* positions are in the photo's own pixels (1100 x 1424) */
    function art(c) {
      var i, a, x;
      c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = GOLD; c.fillStyle = GOLD;
      c.globalAlpha = 0.085; c.lineWidth = 1.6;
      for (x = 120; x < 1300; x += 26) line(c, [x, 520, x - 46, 1424]);
      c.globalAlpha = 1; c.lineWidth = 3.4;
      /* CODE: brackets and a slash */
      var cx = 430, cy = 950;
      line(c, [cx - 40, cy - 46, cx - 92, cy, cx - 40, cy + 46]);
      line(c, [cx + 40, cy - 46, cx + 92, cy, cx + 40, cy + 46]);
      line(c, [cx + 16, cy - 58, cx - 16, cy + 58]);
      word(c, "CODE", cx, cy - 100, 24);
      /* VOICE: a waveform */
      var vx = 700, vy = 930, hs = [14, 34, 58, 40, 70, 30, 52, 22, 10];
      for (i = 0; i < hs.length; i++) line(c, [vx - 96 + i * 24, vy - hs[i], vx - 96 + i * 24, vy + hs[i]]);
      word(c, "VOICE", vx, vy - 112, 24);
      /* CARE: a heart with a pulse through it */
      var hx = 440, hy = 1200;
      c.beginPath();
      c.moveTo(hx, hy + 62);
      c.bezierCurveTo(hx - 110, hy, hx - 70, hy - 80, hx, hy - 34);
      c.bezierCurveTo(hx + 70, hy - 80, hx + 110, hy, hx, hy + 62);
      c.stroke();
      line(c, [hx - 120, hy, hx - 40, hy, hx - 22, hy - 30, hx, hy + 30, hx + 22, hy - 12, hx + 36, hy, hx + 120, hy]);
      word(c, "CARE", hx, hy - 104, 24);
      /* CIRCLE: people around one centre */
      var ox = 720, oy = 1190, R = 66;
      dot(c, ox, oy, R, false);
      for (i = 0; i < 6; i++) { a = i * 1.0472 - 1.5708; dot(c, ox + R * Math.cos(a), oy + R * Math.sin(a), 10, true); line(c, [ox, oy, ox + R * 0.72 * Math.cos(a), oy + R * 0.72 * Math.sin(a)]); }
      dot(c, ox, oy, 14, false);
      word(c, "CIRCLE", ox, oy - 106, 24);
      /* and a small network where the ideas start */
      var nd = [420, 500, 459, 446, 518, 419, 587, 410, 646, 432, 680, 482, 538, 464, 606, 482, 479, 496],
        ed = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 1, 8, 8, 6, 6, 2, 6, 3, 6, 7, 7, 4, 7, 5, 0, 8];
      c.lineWidth = 2; c.globalAlpha = 0.75;
      for (i = 0; i < ed.length; i += 2) line(c, [nd[ed[i] * 2], nd[ed[i] * 2 + 1], nd[ed[i + 1] * 2], nd[ed[i + 1] * 2 + 1]]);
      c.globalAlpha = 1;
      for (i = 0; i < nd.length; i += 2) dot(c, nd[i], nd[i + 1], 5, true);
    }
    function build() {
      if (!figImg.complete || !figImg.naturalWidth) return;
      var nw = fig.offsetWidth, nh = fig.offsetHeight;
      if (!nw || !nh || nw === builtW) return;
      try {
        w = nw; h = nh;
        var dpr = Math.min(win.devicePixelRatio || 1, 2);
        pw = Math.round(w * dpr); ph = Math.round(h * dpr);
        figX.width = pw; figX.height = ph;
        alt = alt || d.createElement("canvas");
        alt.width = pw; alt.height = ph;
        var c = alt.getContext("2d"), k = pw / IW;
        c.drawImage(figImg, 0, 0, pw, ph);
        c.globalCompositeOperation = "source-atop";
        c.fillStyle = "rgba(8,7,5,.72)";
        c.fillRect(0, 0, pw, ph);
        c.save();
        c.setTransform(k, 0, 0, k, 0, 0);
        c.shadowColor = "rgba(246,197,50,.6)";
        c.shadowBlur = 7 * dpr;
        art(c);
        c.restore();
        /* a thin gold edge around me */
        var er = d.createElement("canvas"); er.width = pw; er.height = ph;
        var e = er.getContext("2d"), o = Math.max(1.5, 1.6 * dpr);
        e.drawImage(figImg, 0, 0, pw, ph);
        e.globalCompositeOperation = "destination-in";
        [[o, 0], [-o, 0], [0, o], [0, -o], [o * 0.7, o * 0.7], [-o * 0.7, o * 0.7], [o * 0.7, -o * 0.7], [-o * 0.7, -o * 0.7]].forEach(function (q) { e.drawImage(figImg, q[0], q[1], pw, ph); });
        var rm = d.createElement("canvas"); rm.width = pw; rm.height = ph;
        var r = rm.getContext("2d");
        r.fillStyle = GOLD; r.fillRect(0, 0, pw, ph);
        r.globalCompositeOperation = "destination-in"; r.drawImage(figImg, 0, 0, pw, ph);
        r.globalCompositeOperation = "destination-out"; r.drawImage(er, 0, 0);
        c.globalCompositeOperation = "source-over"; c.globalAlpha = 0.9; c.drawImage(rm, 0, 0); c.globalAlpha = 1;
        er.width = er.height = rm.width = rm.height = 0;
        MW = 112; MH = Math.max(2, Math.round((MW * h) / w));
        mk.width = MW; mk.height = MH; mk2.width = MW; mk2.height = MH;
        builtW = w; heat = 0; shown = false;
        if (pinned) all();
      } catch (err) { alt = null; figX.style.display = "none"; }
    }
    function stamp(x, y, r, a) {
      if (!alt) return;
      var s = MW / w, cx = x * s, cy = y * s, rr = Math.max(2, r * s);
      var g = mkx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      g.addColorStop(0, "rgba(255,255,255," + a + ")");
      g.addColorStop(0.55, "rgba(255,255,255," + (a * 0.6).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,255,255,0)");
      mkx.fillStyle = g; mkx.beginPath(); mkx.arc(cx, cy, rr, 0, 6.2832); mkx.fill();
      heat = 1;
    }
    function tick(dt) {
      if (!alt || pinned) return;
      if (heat < 0.22) {
        if (shown) { ctx.clearRect(0, 0, pw, ph); mkx.clearRect(0, 0, MW, MH); shown = false; }
        heat = 0; return;
      }
      var keep = Math.pow(0.16, dt);
      heat *= keep;
      mkx.globalCompositeOperation = "destination-out";
      mkx.fillStyle = "rgba(0,0,0," + (1 - keep).toFixed(4) + ")";
      mkx.fillRect(0, 0, MW, MH);
      mkx.globalCompositeOperation = "source-over";
      var im = mkx.getImageData(0, 0, MW, MH), p = im.data, v;
      for (var i = 3; i < p.length; i += 4) {
        v = (p[i] - 78) / 46; v = v < 0 ? 0 : v > 1 ? 1 : v;
        p[i] = v * v * (3 - 2 * v) * 255; p[i - 1] = p[i - 2] = p[i - 3] = 255;
      }
      mk2x.putImageData(im, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, pw, ph);
      ctx.drawImage(alt, 0, 0);
      ctx.globalCompositeOperation = "destination-in";
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      ctx.drawImage(mk2, 0, 0, MW, MH, 0, 0, pw, ph);
      ctx.globalCompositeOperation = "source-over";
      shown = true;
    }
    function all() { if (!alt) return; pinned = true; ctx.clearRect(0, 0, pw, ph); ctx.drawImage(alt, 0, 0); shown = true; }
    if (!figImg.complete) figImg.addEventListener("load", build);
    return { build: build, stamp: stamp, tick: tick, all: all, redo: function () { builtW = 0; build(); } };
  })();
  /* where the lens wanders when nobody is touching: code, voice, care, circle */
  var AUTO = [[0.3, 0.64, 0.46, 0.68], [0.56, 0.62, 0.72, 0.66], [0.32, 0.82, 0.5, 0.86], [0.58, 0.8, 0.74, 0.85]];

  /* ---------- the signature in the opening, written as you scroll ---------- */
  var sigPen = sigMaker(sigEl), sigN = sigPen.n;
  if (reduce && sigN) sigPen.draw(1);

  /* ---------- layout ---------- */
  var W = 0, H = 0, docH = 1, L = {}, lastW = -1, lastH = -1, figW = 0, figH = 0;
  function absTop(el) { return el.getBoundingClientRect().top + (win.pageYOffset || 0); }
  function box(el) { return el ? { top: absTop(el), h: el.offsetHeight } : null; }
  function measure() {
    W = root.clientWidth || win.innerWidth;
    H = (heroSticky && heroSticky.offsetHeight) || win.innerHeight;
    mqs.forEach(mqLayout);
    L.hero = box(hero); L.say = box(say); L.sayT = box(sayText); L.open = box(openEl);
    L.film = box(film); L.expo = box(expo); L.outro = box(outro);
    L.outroMe = outroMe ? { top: absTop(outroMe), h: outroMe.offsetHeight, w: outroMe.offsetWidth, cx: outroMe.getBoundingClientRect().left + outroMe.offsetWidth / 2 } : null;
    var wide = W >= 700 && W >= H;
    sc.forEach(function (s) {
      var c = s.cards;
      if (!c) return;
      var flip = s.el.classList.contains("flip");
      s.ax = c.offsetLeft + c.offsetWidth * (wide ? (flip ? 0.4 : 0.6) : 0.5);
      s.ay = c.offsetTop + c.offsetHeight * (wide ? 0.55 : 0.52);
      s.ar = Math.min(c.offsetWidth, c.offsetHeight) * (wide ? 0.5 : 0.56);
    });
    docH = Math.max(1, root.scrollHeight - win.innerHeight);
    if (fx) fx.resize();
    if (made) made.build();
    figW = fig ? fig.offsetWidth : 0; figH = fig ? fig.offsetHeight : 0;
    lastW = win.innerWidth; lastH = win.innerHeight;
  }

  /* ---------- scene helpers ---------- */
  function fmt(v, dec, to) {
    var s = v.toFixed(dec || 0);
    if (to < 10000) return s;
    var parts = s.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }
  function countSet(s, u) {
    for (var i = 0; i < s.counts.length; i++) {
      var el = s.counts[i], to = Number(el.getAttribute("data-count")) || 0, dec = Number(el.getAttribute("data-dec")) || 0;
      var from = to >= 1000 ? to - 25 : 0;
      el.textContent = (el.getAttribute("data-pre") || "") + fmt(from + (to - from) * ease(u), dec, to) + (el.getAttribute("data-suf") || "");
    }
  }
  var FLOW_AT = [1, 2, 5, 7];
  function steps(s, f) {
    var n, i;
    if (s.meds.length) {
      n = clamp(Math.floor((f - 0.2) / 0.085) + 1, 0, s.meds.length);
      if (n !== s.step) {
        s.step = n;
        for (i = 0; i < s.meds.length; i++) { var a = i < n; if (s.meds[i]._auto !== a) { s.meds[i]._auto = a; medSet(s.meds[i]); } }
      }
    } else if (s.chat.length) {
      n = clamp(Math.floor((f - 0.1) / 0.09) + 1, 0, s.chat.length + 1);
      if (n !== s.step) {
        s.step = n;
        for (i = 0; i < s.chat.length; i++) s.chat[i].classList.toggle("show", i < n);
        for (i = 0; i < s.flow.length; i++) s.flow[i].classList.toggle("lit", n >= FLOW_AT[i]);
      }
    } else if (s.towns.length) {
      n = clamp(Math.floor((f - 0.07) / 0.05) + 1, 0, s.towns.length);
      if (n !== s.step) {
        s.step = n;
        for (i = 0; i < s.towns.length; i++) s.towns[i].classList.toggle("lit", i < n);
        for (i = 0; i < s.routes.length; i++) s.routes[i].classList.toggle("lit", i + 1 < n);
      }
    } else if (s.todos.length) {
      n = clamp(Math.floor((f - 0.2) / 0.12) + 1, 0, s.todos.length);
      if (n !== s.step) {
        s.step = n;
        for (i = 0; i < s.todos.length; i++) s.todos[i].classList.toggle("done", i < n);
        if (tn) tn.textContent = String(n);
      }
    }
  }
  function sceneVideos(s, on) {
    s.vids.forEach(function (v) {
      if (on && !reduce) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause();
    });
  }

  /* ---------- frame ---------- */
  var sy = 0, vel = 0, lastT = 0, raf = 0, sdir = 1, ptx = 0, pty = 0, cx = 0, cy = 0, tx = 0, ty = 0, hp = -1, sp = -1, lastScene = -1, fxAlpha = 0;
  var tx2 = -100, ty2 = -100, lmx = 9, lmy = 9, lastDeck = -1;
  var drag = null, uRy = 0, uRx = 0, vRy = 0, burst = 0;
  var lens = { x: 0, y: 0, tx: 0, ty: 0, on: false, until: 0, last: -9999, px: -1, py: -1 };
  var DK = [[-5, 0, -5], [6, 2.5, 4], [-3, -2, -2.5], [5, 1, 6], [-6, 2, -4], [2, -1, 3], [-2, 1, -3], [4, -2, 5]];
  function setVar(el, name, v, digits) { el.style.setProperty(name, v.toFixed(digits == null ? 4 : digits)); }

  function frame(now, snap) {
    var dt = lastT ? clamp((now - lastT) / 1000, 0.001, 0.05) : 0.016;
    lastT = now;
    var target = win.pageYOffset || 0, prev = sy;
    if (snap || reduce || !finePtr || Math.abs(target - sy) > H * 3) sy = target; /* touch: follow the finger exactly, no lag */
    else sy += (target - sy) * (1 - Math.pow(0.0012, dt));
    if (Math.abs(target - sy) < 0.05) sy = target;
    var raw = (sy - prev) / (dt * 60);
    vel += (raw - vel) * 0.18;
    if (Math.abs(vel) < 0.01) vel = 0;
    if (vel > 0.6) sdir += (1 - sdir) * 0.08;
    else if (vel < -0.6) sdir += (-1 - sdir) * 0.08;

    var time = now / 1000, g = 0, ax = W / 2, ay = H * 0.46, ar = Math.min(W, H) * 0.47, show = false, fa = 1, wname = "";
    var isReady = root.classList.contains("ready");

    /* hero */
    var heroOn = false;
    if (L.hero) {
      var p = clamp((sy - L.hero.top) / Math.max(1, L.hero.h - H), 0, 1);
      if (p !== hp) { hp = p; setVar(hero, "--p", p); }
      if (sy < L.hero.top + L.hero.h) {
        show = true; heroOn = p < 0.5;
        ay = H * 0.46 + Math.min(0, L.hero.top + L.hero.h - H - sy);
        ar = Math.min(W, H) * (0.47 + p * 0.35);
      }
    }
    /* the lens over the figure: follows the pointer, wanders by itself when left alone */
    if (fig && made) {
      var fw = figW, fh = figH, R = fw * (finePtr ? 0.2 : 0.25), want = false, auto = false;
      if (heroOn && isReady && !reduce && fw) {
        if (lens.on || now < lens.until) { want = true; lens.last = now; }
        else if (now - lens.last > 2600 && now - readyAt > 1500) {
          var cyc = (now - readyAt - 1500) % 5200, u = cyc / 2300;
          if (u <= 1) {
            var P = AUTO[Math.floor((now - readyAt - 1500) / 5200) % AUTO.length], eu = ease(u);
            want = auto = true;
            lens.tx = fw * lerp(P[0], P[2], eu); lens.ty = fh * lerp(P[1], P[3], eu);
            if (u < 0.04) lens.px = -1;
          }
        }
      }
      if (want) {
        if (lens.px < 0 || auto) { lens.x = lens.tx; lens.y = lens.ty; }
        else { lens.x += (lens.tx - lens.x) * 0.34; lens.y += (lens.ty - lens.y) * 0.34; }
        var st = lens.px < 0 ? 1 : clamp(Math.ceil(Math.hypot(lens.x - lens.px, lens.y - lens.py) / (R * 0.3)), 1, 8), amt = auto ? 0.42 : 0.5;
        for (var si = 1; si <= st; si++)
          made.stamp(lens.px < 0 ? lens.x : lerp(lens.px, lens.x, si / st), lens.px < 0 ? lens.y : lerp(lens.py, lens.y, si / st), R, amt);
        made.stamp(lens.x + Math.cos(time * 1.9) * R * 0.55, lens.y + Math.sin(time * 1.9) * R * 0.55, R * 0.62, amt * 0.8);
        made.stamp(lens.x + Math.cos(time * 1.3 + 2.4) * R * 0.7, lens.y + Math.sin(time * 1.3 + 2.4) * R * 0.5, R * 0.5, amt * 0.7);
        lens.px = lens.x; lens.py = lens.y;
      } else lens.px = -1;
      made.tick(dt);
    }
    /* my signature */
    if (L.open && sigN && !reduce) sigPen.draw(clamp((sy + H * 0.86 - (L.open.top + L.open.h * 0.5)) / (H * 0.46), 0, 1));
    /* in one breath */
    if (L.say && sayText) {
      var q = clamp((sy + H * 0.82 - L.sayT.top) / Math.max(1, L.sayT.h + H * 0.42), 0, 1);
      if (q !== sp) { sp = q; setVar(sayText, "--p", q); }
    }
    /* the story, stacked: phones and tablets held upright read the chapters as plain sections */
    if (stk && NS) {
      var mid = -1, best = 1e9;
      for (var sj = 0; sj < NS; sj++) {
        var ss = sc[sj], rc = ss.el.getBoundingClientRect();
        var fs = clamp((H * 0.9 - rc.top) / Math.max(1, rc.height * 0.75), 0, 1);
        var vis = rc.bottom > 0 && rc.top < H;
        if (vis && !ss.on) { ss.on = true; ss.el.classList.add("on"); sceneVideos(ss, true); if (ss.counts.length && !reduce) { ss.t0 = now; countSet(ss, 0); } }
        else if (!vis && ss.on && rc.bottom < -H) { sceneVideos(ss, false); ss.on = false; }
        if (vis) { steps(ss, Math.max(fs, ss.fmax || 0)); setVar(ss.el, "--f", Math.max(fs, ss.fmax || 0), 3); }
        if (fs > (ss.fmax || 0)) ss.fmax = fs;
        if (ss.t0) { var cs = (now - ss.t0) / 1300; countSet(ss, cs); if (cs >= 1) ss.t0 = 0; }
        var dc = Math.abs(rc.top + rc.height / 2 - H / 2);
        if (vis && dc < best) { best = dc; mid = sj; }
      }
      if (mid >= 0 && L.film && sy + H * 0.5 > L.film.top && sy + H * 0.5 < L.film.top + L.film.h) wname = sc[mid].world;
    }
    /* the story */
    else if (L.film && NS) {
      var range = Math.max(1, L.film.h - H);
      var t = clamp((sy - L.film.top) / range, 0, 1) * NS;
      if (t > NS - 0.0001) t = NS - 0.0001;
      var i = Math.floor(t), f = t - i;
      for (var j = 0; j < NS; j++) {
        var s = sc[j], o = 0, scl = 1, y = 0;
        if (j === i) {
          var a = j === 0 ? 1 : ease(f / 0.16), b = j === NS - 1 ? 0 : ease((f - 0.76) / 0.24);
          o = a * (1 - b); scl = (1.2 - 0.2 * a) * (1 - 0.22 * b); y = -b * H * 0.04;
          setVar(s.el, "--f", f, 3);
          s.el.style.transform = "translate3d(0," + y.toFixed(1) + "px,0) scale(" + scl.toFixed(4) + ")";
          steps(s, f);
          if (s.t0) { var cu = (now - s.t0) / 1300; countSet(s, cu); if (cu >= 1) s.t0 = 0; }
        }
        if (o !== s.o) { s.o = o; s.el.style.opacity = o.toFixed(3); }
        var on = o > 0.02;
        if (on !== s.on) {
          s.on = on;
          s.el.classList.toggle("on", on);
          sceneVideos(s, on);
          if (on && s.counts.length && !reduce) { s.t0 = now; countSet(s, 0); }
        }
      }
      if (i !== lastScene) {
        lastScene = i;
        for (var ri = 0; ri < rail.length; ri++) { rail[ri].classList.toggle("cur", ri === i); rail[ri].classList.toggle("past", ri < i); }
      }
      var filmIn = sy + H > L.film.top && sy < L.film.top + L.film.h;
      if (sy > L.film.top - H * 0.45 && sy < L.film.top + L.film.h - H * 0.55) wname = sc[f > 0.87 && i < NS - 1 ? i + 1 : i].world;
      if (sy >= L.film.top - H) {
        var into = ease((sy - (L.film.top - H)) / H);
        var m = i < NS - 1 ? ease((f - 0.72) / 0.28) : 0;
        g = sy < L.film.top ? into : 1 + i + m;
        if (filmIn) {
          show = true;
          var A = sc[i], B = sc[Math.min(i + 1, NS - 1)];
          var oy = sy < L.film.top ? L.film.top - sy : Math.min(0, L.film.top + L.film.h - H - sy);
          ax = lerp(A.ax, B.ax, m); ay = lerp(A.ay, B.ay, m) + oy; ar = lerp(A.ar, B.ar, m); fa = lerp(A.fxa, B.fxa, m);
        }
      }
    }
    if (wname !== world) {
      world = wname;
      if (wname) root.setAttribute("data-world", wname); else root.removeAttribute("data-world");
      colT = COLS[wname] || COLS[""];
    }
    /* moments: photos thrown onto a pile */
    if (L.expo && dks.length && sy + H > L.expo.top && sy < L.expo.top + L.expo.h) {
      var ND = dks.length, td = clamp((sy - L.expo.top) / Math.max(1, L.expo.h - H), 0, 1) * ND;
      for (var k = 0; k < ND; k++) {
        var e = k === 0 ? 1 : ease(clamp(td - k + 1, 0, 1)), dep = clamp(td - k, 0, 4), rest = DK[k % DK.length], side = k % 2 ? 1 : -1, el = dks[k];
        if (e <= 0) { if (el._v !== 0) { el._v = 0; el.style.visibility = "hidden"; } continue; }
        if (el._v !== 1) { el._v = 1; el.style.visibility = "visible"; }
        var X = ((rest[0] * W) / 100) * e + side * W * 1.05 * (1 - e), Y = (((rest[1] - dep * 1.3) * H) / 100) * e + H * 0.5 * (1 - e);
        var Rr = rest[2] * e + side * 26 * (1 - e), S = (1 - 0.04 * dep) * (0.9 + 0.1 * e);
        el.style.transform = "translate(-50%,-50%) translate3d(" + X.toFixed(1) + "px," + Y.toFixed(1) + "px,0) rotate(" + Rr.toFixed(2) + "deg) scale(" + S.toFixed(4) + ")";
        el.style.setProperty("--d", Math.min(0.6, dep * 0.17).toFixed(3));
      }
      var top = Math.min(ND - 1, Math.floor(td + 0.45));
      if (expo) expo.style.setProperty("--dp", (clamp(td / Math.max(1, ND - 1), 0, 1)).toFixed(3));
      if (top !== lastDeck) {
        if (lastDeck > -1 && dks[lastDeck]) dks[lastDeck].classList.remove("top");
        lastDeck = top; dks[top].classList.add("top");
        if (dnEl) dnEl.textContent = (top + 1 < 10 ? "0" : "") + (top + 1);
        var dcT = document.getElementById("dcT"), dcL = document.getElementById("dcL"), cap = dcT && dcT.parentNode, fc = dks[top].querySelector("figcaption");
        if (cap && fc) { cap.classList.remove("in"); void cap.offsetWidth; dcT.textContent = fc.textContent; dcL.textContent = dks[top].getAttribute("data-line") || ""; cap.classList.add("in"); }
      }
    }
    /* contact */
    if (L.outro && L.outroMe) {
      var op = clamp((sy + H - L.outroMe.top) / (H * 0.85), 0, 1);
      setVar(outro, "--o", ease(op), 3);
      if (sy + H > L.outro.top) {
        var into2 = ease((sy + H - L.outro.top) / H);
        g = (fx ? fx.count - 2 : 5) + into2;
        show = true; fa = 1;
        ax = L.outroMe.cx; ay = L.outroMe.top - sy + L.outroMe.h * 0.42; ar = L.outroMe.w * 0.72;
      }
    }
    /* moving text */
    for (var n = 0; n < mqs.length; n++) {
      var mq = mqs[n];
      if (!mq.w || !mq.vis) continue;
      if (!reduce) mq.x -= mq.dir * sdir * mq.sp * dt * (1 + Math.min(7, Math.abs(vel) * 0.16));
      mq.x = mq.x % mq.w;
      if (mq.x > 0) mq.x -= mq.w;
      mq.t.style.transform = "translate3d(" + mq.x.toFixed(1) + "px,0,0)";
    }
    /* pointer depth (mouse only) */
    if (finePtr) {
      ptx += (tx - ptx) * 0.05; pty += (ty - pty) * 0.05;
      var mxq = Math.round(ptx * 200) / 200, myq = Math.round(pty * 200) / 200;
      if (mxq !== lmx || myq !== lmy) { lmx = mxq; lmy = myq; root.style.setProperty("--mx", String(mxq)); root.style.setProperty("--my", String(myq)); }
    }
    /* particles: drag spins them, a tap makes them burst */
    if (!drag) { uRy += vRy; vRy *= 0.94; uRx *= 0.96; }
    burst *= Math.pow(0.03, dt);
    if (burst < 0.002) burst = 0;
    for (var ci = 0; ci < 3; ci++) col[ci] += (colT[ci] - col[ci]) * (snap ? 1 : 0.07);
    if (fx) {
      fxAlpha += ((show && isReady ? 1 : 0) - fxAlpha) * (snap ? 1 : 0.08);
      if (fxAlpha > 0.01 && show) {
        fx.draw({ g: g, ax: ax + ptx * 14, ay: ay, rad: ar, time: reduce ? 0 : time, ry: uRy, rx: 0.2 + pty * 0.18 + clamp(vel, -30, 30) * 0.004 + uRx, alpha: fxAlpha * fa, burst: burst, col: col });
      } else fx.clear();
    }
    if (bar) bar.style.transform = "scaleX(" + clamp(sy / docH, 0, 1).toFixed(4) + ")";
    if (cursor && finePtr) {
      cx += (tx2 - cx) * 0.22; cy += (ty2 - cy) * 0.22;
      cursor.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0)";
    }
  }

  function loop(now) { raf = win.requestAnimationFrame(loop); frame(now, false); }
  function start() { if (!raf && !d.hidden) raf = win.requestAnimationFrame(loop); }
  function stop() { if (raf) { win.cancelAnimationFrame(raf); raf = 0; lastT = 0; } }
  d.addEventListener("visibilitychange", function () { if (d.hidden) stop(); else start(); });

  var rz = 0;
  function relayout() {
    var nowStk = !!(stkMq && stkMq.matches);
    if (nowStk !== stk) {
      stk = nowStk;
      document.documentElement.classList.toggle("stk", stk);
      for (var q = 0; q < sc.length; q++) {
        var e = sc[q];
        e.el.style.opacity = ""; e.el.style.transform = ""; e.el.classList.remove("on");
        e.o = -1; e.on = false; e.step = -1; e.fmax = 0;
      }
    }
    measure(); frame(clock(), true);
  }
  function onResize() {
    var relocked = lockView();
    var dw = win.innerWidth - lastW, dh = Math.abs(win.innerHeight - lastH);
    if (!relocked && dw === 0 && (!finePtr || (dh > 0 && dh < 140))) return; /* phone address bar sliding: nothing to redo */
    win.clearTimeout(rz);
    rz = win.setTimeout(relayout, 90);
  }
  win.addEventListener("resize", onResize);
  win.addEventListener("orientationchange", function () { win.setTimeout(function () { lockW = 0; lockView(); relayout(); }, 250); });
  win.addEventListener("load", relayout);
  if (d.fonts && d.fonts.ready && d.fonts.ready.then) d.fonts.ready.then(function () { if (made) made.redo(); relayout(); }, relayout);

  /* ---------- pointer ---------- */
  function lensTrack(e) {
    if (!fig || hp > 0.5) return false;
    var b = fig.getBoundingClientRect();
    if (!b.width) return false;
    var inside = e.clientX > b.left && e.clientX < b.right && e.clientY > b.top + b.height * 0.02 && e.clientY < b.bottom;
    if (inside) { lens.tx = ((e.clientX - b.left) / b.width) * fig.offsetWidth; lens.ty = ((e.clientY - b.top) / b.height) * fig.offsetHeight; }
    return inside;
  }
  function busy(el) { return !!(el && el.closest && el.closest("a,button,.menu,.bar,.zoom,video")); }
  win.addEventListener("pointermove", function (e) {
    tx = (e.clientX / Math.max(1, W)) * 2 - 1; ty = (e.clientY / Math.max(1, H)) * 2 - 1;
    tx2 = e.clientX; ty2 = e.clientY;
    if (e.pointerType !== "touch" || drag) {
      var inside = lensTrack(e);
      lens.on = inside;
      if (inside) lens.until = clock() + (e.pointerType === "touch" ? 900 : 0);
    }
    if (drag) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      vRy = dx * 0.009; uRy += vRy;
      if (!drag.touch) uRx = clamp(uRx + dy * 0.005, -0.8, 0.8);
      drag.x = e.clientX; drag.y = e.clientY;
    }
  }, { passive: true });
  win.addEventListener("pointerdown", function (e) {
    drag = { x: e.clientX, y: e.clientY, moved: 0, t: clock(), touch: e.pointerType === "touch", tgt: e.target };
    if (e.pointerType === "touch" && lensTrack(e)) { lens.on = true; lens.until = clock() + 1400; }
  }, { passive: true });
  function pointerEnd(e) {
    if (drag && e.type === "pointerup" && drag.moved < 12 && clock() - drag.t < 450 && !busy(drag.tgt)) burst = 1;
    if (drag && drag.touch) lens.on = false;
    drag = null;
  }
  win.addEventListener("pointerup", pointerEnd, { passive: true });
  win.addEventListener("pointercancel", pointerEnd, { passive: true });
  d.addEventListener("pointerleave", function () { lens.on = false; }, { passive: true });
  if (cursor && finePtr) {
    d.addEventListener("pointerover", function (e) {
      var el = e.target && e.target.closest ? e.target.closest("a,button,.card,.dk,.hero-fig") : null;
      cursor.classList.toggle("big", !!el);
    }, { passive: true });
  }

  /* ---------- the workflow, opened full screen ---------- */
  (function () {
    var from = null;
    function close() {
      var z = $(".zoom:not([hidden])");
      if (!z) return;
      z.hidden = true; root.classList.remove("zoomed");
      if (from && from.focus) from.focus();
    }
    $$("[data-zoom]").forEach(function (b) {
      b.addEventListener("click", function () {
        var z = d.getElementById(b.getAttribute("data-zoom"));
        if (!z) return;
        from = b; z.hidden = false; root.classList.add("zoomed");
        var x = $("[data-zoom-close]", z); if (x) x.focus();
      });
    });
    $$("[data-zoom-close]").forEach(function (b) { b.addEventListener("click", close); });
    d.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  })();

  relayout();
  if (made && /[#&]made\b/.test(win.location.hash)) made.all();
  start();
})();

/* ---------- brand film: plays while on screen ---------- */
(function () {
  "use strict";
  var sec = document.querySelector("[data-bf]");
  if (!sec) return;
  var v = sec.querySelector(".bf-v"), snd = sec.querySelector(".bf-snd");
  var loaded = false, visible = false, wantSound = false;
  function sync() {
    if (visible) {
      if (!loaded) { v.preload = "auto"; v.load(); loaded = true; }
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    } else if (!v.paused) v.pause();
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting && (es[0].intersectionRatio > 0.35 || wantSound); sync(); }, { threshold: [0, 0.35, 0.6] }).observe(v);
  } else { visible = true; sync(); }
  snd.addEventListener("click", function () {
    wantSound = !wantSound; v.muted = !wantSound;
    snd.setAttribute("aria-pressed", String(wantSound));
    snd.querySelector("span").textContent = wantSound ? "Sound off" : "Sound on";
    if (wantSound) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden) v.pause(); else sync(); });
})();

/* Phones and tablets: the header shows only at the very top of the page, never while scrolling. */
(function () {
  "use strict";
  var bar = document.querySelector(".bar");
  if (!bar || !window.matchMedia) return;
  var touch = window.matchMedia("(hover: none), (pointer: coarse), (max-aspect-ratio: 1/1)");
  var hidden = false, ticking = false;
  function update() {
    ticking = false;
    var open = document.documentElement.classList.contains("menu-open") || bar.querySelector('[aria-expanded="true"]');
    var hide = touch.matches && !open && window.pageYOffset > 60;
    if (hide !== hidden) { hidden = hide; bar.classList.toggle("bar-off", hide); }
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener("resize", update);
  update();
})();
