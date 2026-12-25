/* =========================================================================
   DH FOODS E-MAGAZINE · main.js
   Hiệu ứng cuộn, chữ chạy, số đếm, bản đồ, điểm chạm sản phẩm…
   Không dùng thư viện ngoài.
   ========================================================================= */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement, body = doc.body;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var hasIO = 'IntersectionObserver' in window;
  var SVGNS = 'http://www.w3.org/2000/svg';

  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fmt(n, dec) {
    dec = dec || 0;
    return n.toLocaleString('vi-VN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  /* ---------- 1. Tách chữ để chạy từng từ ---------- */
  function splitWords(el) {
    var idx = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (k) {
        if (k.nodeType === 3) {
          if (!k.textContent.trim()) return;
          var frag = doc.createDocumentFragment();
          k.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(doc.createTextNode(part)); return; }
            var s = doc.createElement('span');
            s.className = 'w';
            s.style.setProperty('--i', idx++);
            s.textContent = part;
            frag.appendChild(s);
          });
          node.replaceChild(frag, k);
        } else if (k.nodeType === 1 && k.namespaceURI !== SVGNS) {
          walk(k);
        }
      });
    })(el);
  }
  $$('.split').forEach(splitWords);

  /* ---------- 2. Hiện dần khi cuộn tới ---------- */
  var io = hasIO ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      if (e.intersectionRatio >= 0.15 || e.intersectionRect.height >= window.innerHeight * 0.3) {
        e.target.classList.add('in');
        io.unobserve(e.target);
        if (e.target._onIn) e.target._onIn();
      }
    });
  }, { threshold: [0, 0.05, 0.15, 0.3], rootMargin: '0px 0px -6% 0px' }) : null;

  function observe(el, cb) {
    if (cb) el._onIn = cb;
    if (io) io.observe(el);
    else { el.classList.add('in'); if (cb) cb(); }
  }
  $$('.rv, .split, .io').forEach(function (el) { observe(el); });

  /* ---------- 3. Số đếm ---------- */
  function countUp(el) {
    var end = parseFloat(el.getAttribute('data-count'));
    var dec = parseInt(el.getAttribute('data-dec') || '0', 10);
    if (reduce) { el.textContent = fmt(end, dec); return; }
    var t0 = null, dur = 1700;
    el.textContent = fmt(0, dec);
    function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(p < 1 ? end * e : end, dec);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  $$('[data-count]').forEach(function (el) { observe(el, function () { countUp(el); }); });

  /* ---------- 4. Thanh tiến trình, thanh trên, chương đang đọc ---------- */
  var progress = $('#progress'), topbar = $('#topbar'), totop = $('#totop');
  var chapLabel = $('#chap-label'), dotsNav = $('#dots');
  var timeline = $('#timeline'), rail = $('#tl-rail');
  var chapters = $$('[data-chap]');
  var menuLinks = $$('#menu a');
  var pars = reduce ? [] : $$('[data-par]');
  var dots = [];
  var curChap = null, railTop = 0, railBottom = 0;

  menuLinks.forEach(function (a) {
    var num = a.querySelector('span').textContent;
    var name = a.textContent.replace(num, '').trim();
    var d = doc.createElement('a');
    d.href = a.getAttribute('href');
    d.setAttribute('data-label', name);
    d.setAttribute('aria-label', 'Chương ' + num + ': ' + name);
    dotsNav.appendChild(d);
    dots.push(d);
  });

  function setChap(el) {
    curChap = el;
    var n = el.getAttribute('data-chap');
    chapLabel.querySelector('b').textContent = n;
    chapLabel.querySelector('span').textContent = el.getAttribute('data-title');
    var idx = parseInt(n, 10) - 1;
    menuLinks.forEach(function (a, i) {
      a.classList.toggle('active', i === idx);
      if (i === idx) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    dots.forEach(function (a, i) { a.classList.toggle('active', i === idx); });
    dotsNav.classList.toggle('on-light', el.getAttribute('data-tone') === 'light');
  }

  function layoutRail() {
    if (!timeline || !rail) return;
    var tls = $$('.tl', timeline);
    if (!tls.length) return;
    var first = tls[0], last = tls[tls.length - 1];
    var d1 = $('.tl__dot', first), d2 = $('.tl__dot', last);
    railTop = first.offsetTop + d1.offsetTop + d1.offsetHeight / 2;
    railBottom = timeline.offsetHeight - (last.offsetTop + d2.offsetTop + d2.offsetHeight / 2);
    rail.style.top = railTop + 'px';
    rail.style.bottom = railBottom + 'px';
  }

  var ticking = false;
  function update() {
    ticking = false;
    var y = window.pageYOffset || root.scrollTop;
    var vh = window.innerHeight;
    var max = root.scrollHeight - vh;
    progress.style.transform = 'scaleX(' + (max > 0 ? clamp(y / max, 0, 1) : 0).toFixed(4) + ')';
    topbar.classList.toggle('solid', y > 40);
    totop.classList.toggle('show', y > vh * 1.2);

    var line = vh * 0.4, cur = chapters[0];
    for (var i = 0; i < chapters.length; i++) {
      if (chapters[i].getBoundingClientRect().top <= line) cur = chapters[i]; else break;
    }
    if (cur !== curChap) setChap(cur);

    if (timeline && rail) {
      var r = timeline.getBoundingClientRect();
      var len = r.height - railTop - railBottom;
      var p = len > 0 ? (vh * 0.62 - (r.top + railTop)) / len : 0;
      rail.style.setProperty('--p', clamp(p, 0, 1).toFixed(4));
    }

    pars.forEach(function (el) {
      var box = el.parentElement.getBoundingClientRect();
      if (box.bottom < -100 || box.top > vh + 100) return;
      var off = (box.top + box.height / 2 - vh / 2) * parseFloat(el.getAttribute('data-par'));
      el.style.transform = 'translate3d(0,' + off.toFixed(1) + 'px,0)';
    });
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } hideTip(); }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { layoutRail(); onScroll(); });
  window.addEventListener('load', function () { layoutRail(); update(); });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { layoutRail(); update(); });
  layoutRail();
  update();

  /* ---------- 5. Mục lục ---------- */
  var menuBtn = $('#menu-btn'), menu = $('#menu');
  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.querySelector('.sr-only').textContent = open ? 'Đóng mục lục' : 'Mở mục lục';
    if (open) {
      setTimeout(function () {
        var a = menu.querySelector('a.active') || menu.querySelector('a');
        if (a) a.focus({ preventScroll: true });
      }, 300);
    }
  }
  menuBtn.addEventListener('click', function () { setMenu(!body.classList.contains('menu-open')); });
  menuLinks.forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && body.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); }
  });
  totop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  });

  /* ---------- 6. Chú thích nổi (tooltip) ---------- */
  var tip = $('#tip'), tipTimer = null;
  function showTip(text, x, y, ms) {
    tip.textContent = text;
    tip.style.left = clamp(x, 130, window.innerWidth - 130) + 'px';
    tip.style.top = Math.max(y, 60) + 'px';
    tip.classList.add('show');
    clearTimeout(tipTimer);
    if (ms) tipTimer = setTimeout(hideTip, ms);
  }
  function hideTip() { if (tip) tip.classList.remove('show'); }

  $$('[data-tip]').forEach(function (el) {
    var text = el.getAttribute('data-tip');
    el.addEventListener('mousemove', function (e) { showTip(text, e.clientX, e.clientY); });
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('focus', function () {
      var b = el.getBoundingClientRect();
      showTip(text, b.left + b.width / 2, b.top);
    });
    el.addEventListener('blur', hideTip);
    el.addEventListener('click', function () {
      var b = el.getBoundingClientRect();
      showTip(text, b.left + b.width / 2, b.top, 2600);
    });
  });

  /* ---------- 7. Điểm chạm trên ảnh sản phẩm ---------- */
  $$('.prod').forEach(function (prod) {
    var hots = $$('.hot', prod), notes = $$('.notes li', prod);
    function act(n) {
      hots.forEach(function (h) {
        var on = h.getAttribute('data-note') === n;
        h.classList.toggle('on', on);
        h.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      notes.forEach(function (li) { li.classList.toggle('on', li.getAttribute('data-note') === n); });
    }
    function noteText(n) {
      var li = prod.querySelector('.notes li[data-note="' + n + '"] span');
      return li ? li.textContent : '';
    }
    hots.forEach(function (h) {
      var n = h.getAttribute('data-note');
      h.setAttribute('aria-pressed', 'false');
      h.addEventListener('click', function () {
        act(n);
        var b = h.getBoundingClientRect();
        showTip(noteText(n), b.left + b.width / 2, b.top, 3800);
      });
      h.addEventListener('mouseenter', function () {
        act(n);
        var b = h.getBoundingClientRect();
        showTip(noteText(n), b.left + b.width / 2, b.top);
      });
      h.addEventListener('mouseleave', hideTip);
    });
    notes.forEach(function (li) {
      var n = li.getAttribute('data-note');
      li.addEventListener('mouseenter', function () { act(n); });
      li.addEventListener('click', function () { act(n); });
    });
  });

  /* ---------- 8. Vòng 30 giây – Muối Ớt Chanh ---------- */
  (function () {
    var bar = $('#ring-bar'), sec = $('#ring-sec'), bottle = $('#ring-bottle'), cnt = $('#bottle-count');
    if (!bar) return;
    var C = 263.9, start = performance.now(), last = 0, visible = !hasIO, running = false;
    function loop() {
      var el = (performance.now() - start) / 1000;
      var cyc = Math.floor(el / 30), rem = el % 30;
      bar.style.strokeDashoffset = (C * (1 - rem / 30)).toFixed(1);
      sec.textContent = Math.max(1, Math.ceil(30 - rem));
      if (cyc !== last) {
        last = cyc;
        cnt.textContent = fmt(cyc);
        if (!reduce) { bottle.classList.remove('pop'); void bottle.offsetWidth; bottle.classList.add('pop'); }
      }
      if (visible) { if (reduce) setTimeout(loop, 1000); else requestAnimationFrame(loop); }
      else running = false;
    }
    function kick() { if (!running) { running = true; loop(); } }
    if (hasIO) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) kick(); })
        .observe(bar.closest('.ring-card'));
    } else kick();
  })();

  /* ---------- 9. Tàn gia vị bay ở phần kết ---------- */
  (function () {
    var box = $('#embers');
    if (!box || reduce) return;
    var icons = ['i-chili', 'i-pepper', 'i-anise', 'i-chili-g', 'i-leaf', 'i-salt', 'i-lime'];
    for (var i = 0; i < 16; i++) {
      var s = doc.createElement('span');
      s.className = 'ember';
      s.style.setProperty('--x', (Math.random() * 96).toFixed(1) + '%');
      s.style.setProperty('--s', (18 + Math.random() * 26).toFixed(0) + 'px');
      s.style.setProperty('--dur', (9 + Math.random() * 9).toFixed(1) + 's');
      s.style.setProperty('--del', (-Math.random() * 16).toFixed(1) + 's');
      s.style.setProperty('--rot', (Math.random() > 0.5 ? '' : '-') + (120 + Math.floor(Math.random() * 240)) + 'deg');
      var svg = doc.createElementNS(SVGNS, 'svg');
      var use = doc.createElementNS(SVGNS, 'use');
      use.setAttribute('href', '#' + icons[i % icons.length]);
      svg.appendChild(use);
      s.appendChild(svg);
      box.appendChild(s);
    }
  })();

  /* ---------- 10. Câu hỏi “Còn bạn?” (chỉ hiển thị, không gửi dữ liệu) ---------- */
  (function () {
    var btns = $$('#ask-opts button'), out = $('#ask-thanks');
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        out.textContent = b.getAttribute('data-msg');
      });
    });
  })();

  function mk(tag, attrs, parent) {
    var e = doc.createElementNS(SVGNS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* ---------- 11. Bản đồ nguyên liệu Việt Nam ---------- */
  (function () {
    var svg = $('#vnmap'), list = $('#spice-list');
    if (!svg || !list) return;
    var K = 36, LON0 = 101.8, LAT0 = 23.6, PAD = 12;
    function P(lon, lat) { return [(lon - LON0) * K + PAD, (LAT0 - lat) * K + PAD]; }
    function d(pts) {
      return 'M' + pts.map(function (p) { var q = P(p[0], p[1]); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z';
    }
    // Đường viền giản lược (kinh độ, vĩ độ)
    var VN = [[102.14,22.40],[102.6,22.78],[103.0,22.55],[103.35,22.8],[103.97,22.52],[104.35,22.72],[104.8,22.9],[105.32,23.39],[105.9,22.95],[106.25,22.92],[106.72,22.82],[106.68,22.35],[106.75,21.97],[107.35,21.62],[108.05,21.55],
      [107.6,21.25],[107.1,20.95],[106.75,20.7],[106.55,20.25],[106.15,19.98],[105.85,19.6],[105.75,19.05],[105.95,18.6],[106.45,18.05],[106.75,17.45],[107.15,16.95],[107.65,16.55],[108.2,16.1],[108.65,15.55],[108.9,15.1],[109.1,14.45],[109.25,13.75],[109.3,13.1],[109.46,12.68],[109.2,12.25],[109.2,11.7],[109.0,11.35],[108.7,11.05],[108.1,10.85],[107.6,10.55],[107.1,10.38],[106.8,10.4],[106.65,10.05],[106.4,9.7],[106.15,9.4],[105.85,9.15],[105.45,8.8],[105.05,8.62],[104.75,8.58],
      [104.82,9.05],[104.95,9.6],[105.08,10.02],[104.8,10.22],[104.47,10.42],
      [104.95,10.85],[105.3,10.95],[105.8,11.05],[106.18,10.98],[106.15,11.35],[106.45,11.68],[106.95,11.95],[107.55,12.25],[107.55,12.75],[107.6,13.45],[107.45,14.05],[107.55,14.7],
      [107.45,15.25],[107.2,15.75],[107.05,16.2],[106.6,16.6],[106.35,17.15],[106.0,17.55],[105.6,17.95],[105.15,18.35],[104.6,18.75],[104.05,19.2],[103.88,19.32],[104.15,19.75],[104.55,20.05],[104.4,20.45],[104.0,20.72],[103.55,20.7],[103.2,20.85],[102.95,21.25],[102.65,21.65],[102.35,22.05]];
    var PQ = [[103.85,10.42],[104.02,10.47],[104.08,10.3],[104.05,10.12],[103.98,10.02],[103.92,10.15],[103.88,10.3]];

    var sea = P(111.25, 14.55);
    mk('text', { x: sea[0], y: sea[1], 'class': 'sea-lab', 'text-anchor': 'middle' }, svg).textContent = 'BIỂN ĐÔNG';
    var vd = d(VN);
    mk('path', { d: vd, 'class': 'land land-fill' }, svg);
    var draw = mk('path', { d: vd, 'class': 'land-draw' }, svg);
    draw.style.setProperty('--len', Math.ceil(draw.getTotalLength ? draw.getTotalLength() : 3000));
    mk('path', { d: d(PQ), 'class': 'land land-fill' }, svg);
    var cd = P(106.6, 8.68);
    mk('circle', { cx: cd[0], cy: cd[1], r: 2.4, 'class': 'isl' }, svg);

    // Quần đảo Hoàng Sa và Trường Sa (Trường Sa vẽ thu gọn vị trí để vừa khung)
    function islands(pts, label, lx, ly) {
      pts.forEach(function (p) { var q = P(p[0], p[1]); mk('circle', { cx: q[0], cy: q[1], r: 1.9, 'class': 'isl' }, svg); });
      var l = P(lx, ly);
      var t = mk('text', { x: l[0], y: l[1], 'class': 'isl-lab', 'text-anchor': 'middle' }, svg);
      mk('tspan', { x: l[0], dy: 0 }, t).textContent = 'Quần đảo';
      mk('tspan', { x: l[0], dy: '1.15em' }, t).textContent = label;
    }
    islands([[111.6,16.5],[111.75,16.42],[111.95,16.55],[112.2,16.95],[112.35,16.8],[111.85,16.25],[112.05,16.35]], 'Hoàng Sa', 111.95, 15.95);
    islands([[111.55,10.2],[111.9,10.42],[112.2,10.0],[112.42,9.72],[111.8,9.62],[112.1,9.3],[112.5,10.25],[111.95,9.92]], 'Trường Sa', 112.0, 8.95);

    function city(lon, lat, name, dx, dy, anchor) {
      var q = P(lon, lat);
      mk('circle', { cx: q[0], cy: q[1], r: 3.2, fill: '#073D2D', stroke: '#fff', 'stroke-width': 1.2 }, svg);
      mk('text', { x: q[0] + dx, y: q[1] + dy, 'class': 'city-lab', 'text-anchor': anchor }, svg).textContent = name;
    }
    city(105.85, 21.03, 'Hà Nội', -7, 4, 'end');
    city(106.7, 10.78, 'TP.HCM', -7, -8, 'end');

    var colors = { n: '#266958', c: '#B32E31', s: '#C9551A' };
    var items = $$('li', list), pins = [];
    var gPins = mk('g', { 'class': 'pins' }, svg);
    function setActive(i) {
      pins.forEach(function (g, j) { g.classList.toggle('on', j === i); });
      items.forEach(function (li, j) { li.classList.toggle('on', j === i); });
      gPins.appendChild(pins[i]);
    }
    items.forEach(function (li, i) {
      var p = P(+li.getAttribute('data-lon'), +li.getAttribute('data-lat'));
      var b = [p[0] + (+li.getAttribute('data-dx')), p[1] + (+li.getAttribute('data-dy'))];
      var col = colors[li.getAttribute('data-r')];
      var g = mk('g', { 'class': 'pin' }, gPins);
      g.style.transitionDelay = (1.3 + i * 0.09).toFixed(2) + 's';
      mk('title', {}, g).textContent = (i + 1) + '. ' + li.querySelector('b').textContent + ' – ' + li.querySelector('div span').textContent;
      mk('line', { x1: p[0], y1: p[1], x2: b[0], y2: b[1], 'class': 'lead' }, g);
      var pulse = mk('circle', { cx: p[0], cy: p[1], r: 6, fill: col, opacity: 0.5, 'class': 'pulse' }, g);
      pulse.style.animationDelay = (-i * 0.19).toFixed(2) + 's';
      mk('circle', { cx: p[0], cy: p[1], r: 3.2, fill: col, stroke: '#fff', 'stroke-width': 1.2 }, g);
      var badge = mk('g', { 'class': 'badge' }, g);
      mk('circle', { cx: b[0], cy: b[1], r: 11, fill: col }, badge);
      mk('text', { x: b[0], y: b[1] }, badge).textContent = String(i + 1);
      pins.push(g);
      function on() { setActive(i); }
      g.addEventListener('mouseenter', on);
      g.addEventListener('click', on);
      li.addEventListener('mouseenter', on);
      li.addEventListener('click', on);
      li.addEventListener('focus', on);
      li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); on(); } });
    });
  })();

  /* ---------- 12. Bản đồ thế giới chấm bi + tuyến bay ---------- */
  (function () {
    var svg = $('#worldmap');
    if (!svg) return;
    var KX = 3;
    function P(lon, lat) { if (lon < -25) lon += 360; return [(lon + 15) * KX, (70 - lat) * KX]; }
    function d(pts) {
      return 'M' + pts.map(function (p) { var q = P(p[0], p[1]); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z';
    }
    var LANDS = [
      // Á – Âu
      [[-9,37],[-9,43],[-2,43.5],[-1.5,46],[-4.5,48],[-1,49.5],[2,51],[4,52],[5,53.5],[8,54],[8.5,57],[10.5,57.5],[10,59],[7,58],[5,59],[5,62],[10,64],[14,67],[19,70],[28,71],[33,69.5],[41,67],[44,68.5],[54,69],[60,70],[69,73],[80,73],[100,77],[115,74],[130,72],[150,71],[170,70],[188,67],[180,65],[178,62],[170,60],[163,60],[160,54],[157,51],[156,57],[152,59],[143,59],[137,55],[141,52],[140,48],[135,43],[130,42],[129,40],[129,35],[126,35],[126,38],[125,40],[121,39],[122,37],[119,35],[121,32],[122,30],[120,26],[117,23],[113,22],[110,21],[108,21.5],[106,20],[106,18],[108,15],[109,12],[107,10.5],[105,8.6],[104,10],[101,13],[100,10],[99,8],[100,6],[103,1.5],[101,3],[98,8],[98,12],[97,16],[94,16],[92,21],[90,22],[86,20],[80,15],[80,10],[77,8],[73,16],[72,21],[67,24],[62,25],[57,25],[56,27],[52,28],[50,30],[48,30],[51,25],[56,24],[58,22],[56,18],[52,16],[45,13],[43,13],[39,21],[35,28],[34,31],[35,36],[30,36.5],[27,37],[26,40],[23,40],[24,38],[22,37],[21,39],[19.5,41.5],[18.5,40.2],[16,38],[15.6,40],[12,42],[10,44],[7,43.5],[3,43],[3,42],[0,39],[-1,37],[-5,36]],
      // Châu Phi
      [[-17,21],[-16,28],[-9,32],[-6,36],[10,37],[11,33],[20,31],[25,32],[32,31],[34,28],[37,22],[43,12],[51,12],[48,5],[42,-1],[40,-10],[40,-16],[35,-24],[32,-29],[27,-34],[20,-35],[18,-31],[15,-27],[12,-17],[13,-8],[9,-1],[9,4],[4,6],[-4,5],[-8,4],[-13,8],[-17,14]],
      [[-5,50],[1.5,51],[1.7,52.7],[0,53.5],[-1.5,55],[-2,57.5],[-3,58.6],[-5,58.5],[-6,57],[-5,55],[-3,54.5],[-4.5,53.3],[-5,52]],
      [[-6,52],[-6,54],[-7.5,55.3],[-10,54],[-10,51.5]],
      [[130,31],[131.5,33.5],[133,34.3],[135,33.6],[136.8,34.5],[139,34.7],[140.8,35.7],[141,38],[142,40],[141.4,41.4],[140,40.5],[139.7,38.5],[138,37],[136.2,36.2],[133,35.5],[131,34.5],[130,33.2]],
      [[140,42],[141,45.4],[145.5,44],[143,42]],
      [[142,46],[143,49],[143.3,53],[142.5,54],[142,51],[141.8,46.5]],
      [[120.1,22.5],[121.9,25.1],[121.6,25.3],[120.2,23.6]],
      [[108.6,18.5],[110,20],[111,19.6],[110,18.2]],
      [[120,14],[120.6,18.5],[122.2,18.5],[122,16],[124,13],[121.5,13.6]],
      [[122,10],[124,12.4],[125.6,11.2],[123.2,9.5]],
      [[122,7],[125,9.8],[126.5,7],[125.5,5.8],[123.5,7.5]],
      [[109,1.5],[110,-2.5],[114,-3.8],[116.5,-2],[118,1],[119,5],[117,7],[115.5,5],[113,3],[111,1.8]],
      [[95.3,5.6],[98,4],[103,-1],[106,-5.8],[104.5,-5.8],[101,-3],[98,0],[95.3,3]],
      [[105.5,-6],[108,-6.4],[112,-6.8],[114.5,-7.8],[112,-8.4],[108,-7.8],[105.5,-6.8]],
      [[119.4,-5.5],[119.6,0],[121,1.2],[125,1.5],[121,0.5],[123.2,-1],[121.5,-1.8],[122.5,-5],[120.6,-2.8],[120.4,-5.5]],
      [[131,-1],[135,-3.5],[138,-1.6],[141,-2.6],[145,-4.5],[148,-6],[150,-10.5],[147,-10],[143,-9],[141,-9],[138,-8],[137,-5],[134,-4],[132,-2.5]],
      [[114,-22],[113.5,-26],[115,-34],[118,-35],[123,-34],[129,-31.6],[132,-32],[135,-34.8],[138,-35],[140,-38],[146,-39],[150,-37.5],[153,-32],[153.5,-28],[153,-25],[150,-22],[146,-19],[145.5,-15],[143.5,-14],[142.5,-10.7],[141.5,-13],[141.5,-17],[139,-17],[136.5,-15.5],[136.8,-12],[132.5,-11.5],[130,-13],[127,-14],[125,-15.5],[122,-17.5],[121,-19.5],[117,-20.7]],
      [[145,-41],[148,-41],[148,-43],[146.5,-43.5],[145,-42]],
      [[172.7,-34.5],[175,-37],[178.5,-37.7],[177,-39.3],[175,-41.5],[174.5,-39.5],[173.8,-39]],
      [[172.7,-40.5],[174.3,-41.7],[173,-43.8],[171,-45],[169,-46.6],[166.5,-46],[168,-44],[171,-42]],
      [[49.3,-12],[50.5,-15.5],[49.5,-17],[47.5,-25],[45,-25.5],[43.5,-22],[44,-17],[47,-15]],
      [[79.8,6],[80,9.8],[81.8,7.5],[81.2,6.2]],
      // Bắc Mỹ (phần phía tây nằm trong khung)
      [[-168,66],[-162,70],[-156,71.3],[-141,69.7],[-128,70],[-115,68.5],[-95,68],[-85,66],[-80,63],[-94,59],[-90,57],[-82,55],[-79,52],[-75,55],[-66,58.5],[-61,56],[-56,52],[-60,47],[-66,44.5],[-70,42],[-74,40.5],[-76,38],[-76,35],[-81,31],[-80,26],[-81.5,25],[-83,29.5],[-89,30],[-94,29.5],[-97.5,27],[-97.5,22],[-95,18.5],[-91,18.7],[-87,21.5],[-88,16],[-84,15.5],[-83,10],[-79.5,9],[-78,8],[-80,7.5],[-83,8.3],[-86,11],[-91,14],[-95,16],[-101,17.5],[-105,20],[-105.6,23],[-109.5,26],[-112.5,29.7],[-114.7,31.7],[-114,30],[-110,24],[-112,24.5],[-114.5,28],[-117,32.5],[-118.5,34],[-120.6,34.6],[-122.4,37.5],[-124,40.4],[-124.5,43],[-124,46.2],[-124.7,48.4],[-123,49],[-127,50.5],[-130,54],[-133,57],[-137,58.5],[-141,60],[-146,60.8],[-150,61],[-152,59],[-154,58],[-157.5,57],[-161,55.5],[-164.5,54.5],[-162,56],[-158,58.5],[-162,59.8],[-164.8,62.5],[-163,64],[-166,64.6]]
    ];
    var VNS = [[102.2,22.4],[105.3,23.4],[106.7,22.8],[108,21.5],[106,19.5],[106.5,17.5],[108.3,16],[109.4,12.6],[108.9,11.3],[107.1,10.4],[105,8.6],[104.5,10.4],[106.2,11.4],[107.6,12.3],[107.5,14.6],[106.6,16.6],[105.2,18.3],[104,19.2],[103.2,20.8]];

    var defs = mk('defs', {}, svg);
    var pat = mk('pattern', { id: 'dotpat', width: 7, height: 7, patternUnits: 'userSpaceOnUse' }, defs);
    mk('circle', { cx: 3.5, cy: 3.5, r: 1.6, fill: '#FFFDE4', 'fill-opacity': 0.4 }, pat);
    var gLand = mk('g', {}, svg);
    LANDS.forEach(function (pts) { mk('path', { d: d(pts), 'class': 'land' }, gLand); });
    mk('path', { d: d(VNS), 'class': 'vn' }, svg);

    var home = P(106.7, 10.8);
    var gRoutes = mk('g', {}, svg);
    var gDest = mk('g', {}, svg);
    var DEST = [
      { n: 'Anh · Hà Lan', lon: -0.1, lat: 51.5, dx: '-0.7em', dy: '-0.75em', a: 'start', plane: 1 },
      { n: '', lon: 4.9, lat: 52.4 },
      { n: 'Pháp', lon: 7.75, lat: 48.6, dx: '0.4em', dy: '1.15em', a: 'start', ev: 1 },
      { n: 'Nga', lon: 37.6, lat: 55.75, dx: '0.5em', dy: '1em', a: 'start' },
      { n: 'Hàn Quốc', lon: 127, lat: 37.5, dx: '-0.45em', dy: '-0.45em', a: 'end' },
      { n: 'Nhật Bản', lon: 139.7, lat: 35.7, dx: '0.5em', dy: '0.6em', a: 'start', plane: 1 },
      { n: 'Úc', lon: 151.2, lat: -33.9, dx: '0.5em', dy: '0.35em', a: 'start', plane: 1 },
      { n: 'Mỹ', lon: -118.2, lat: 34, dx: '-0.5em', dy: '-0.45em', a: 'end', plane: 1 },
      { n: 'Singapore', lon: 103.8, lat: 1.35, dx: '-0.4em', dy: '1.1em', a: 'end', ev: 1 }
    ];
    DEST.forEach(function (o, i) {
      var e = P(o.lon, o.lat);
      var mx = (home[0] + e[0]) / 2, my = (home[1] + e[1]) / 2;
      var vx = e[0] - home[0], vy = e[1] - home[1], len = Math.sqrt(vx * vx + vy * vy) || 1;
      var nx = vy / len, ny = -vx / len;
      if (ny > 0) { nx = -nx; ny = -ny; }
      var bend = len * 0.22;
      var cx = mx + nx * bend, cy = my + ny * bend;
      var id = 'route-' + i;
      var delay = 0.35 + i * 0.18;
      var r = mk('path', { id: id, d: 'M' + home[0].toFixed(1) + ' ' + home[1].toFixed(1) + 'Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + e[0].toFixed(1) + ' ' + e[1].toFixed(1), 'class': o.ev ? 'route ev' : 'route route-draw' }, gRoutes);
      r.style.setProperty('--d', delay.toFixed(2) + 's');
      if (!o.ev && r.getTotalLength) r.style.setProperty('--len', Math.ceil(r.getTotalLength()));

      var g = mk('g', { 'class': 'dest' }, gDest);
      g.style.setProperty('--d', (delay + 1.1).toFixed(2) + 's');
      var p = mk('circle', { cx: e[0], cy: e[1], r: 6, fill: o.ev ? '#B6D434' : '#FFD302', opacity: 0.45, 'class': 'p' }, g);
      p.style.animationDelay = (-i * 0.3).toFixed(1) + 's';
      mk('circle', { cx: e[0], cy: e[1], r: 3.6, fill: o.ev ? '#B6D434' : '#FFD302' }, g);
      if (o.n) mk('text', { x: e[0], y: e[1], dx: o.dx, dy: o.dy, 'text-anchor': o.a, 'class': o.ev ? 'dlab ev' : 'dlab' }, g).textContent = o.n;

      if (o.plane && !reduce) {
        var tr = mk('g', { 'class': 'traveler' }, gRoutes);
        var body2 = mk('g', { 'class': 'plane-body' }, tr);
        mk('path', { d: 'M-8 0L5-1.6 9 0 5 1.6ZM-1-1.2-4.5-7H-2L3.5-1.2ZM-1 1.2-4.5 7H-2L3.5 1.2ZM-6.5-.9-8.5-3.6H-7L-4.6-.9ZM-6.5.9-8.5 3.6H-7L-4.6.9Z', fill: '#FFFDE4' }, body2);
        var am = mk('animateMotion', { dur: (5.5 + i * 0.35).toFixed(2) + 's', repeatCount: 'indefinite', rotate: 'auto', begin: (2.6 + i * 0.25).toFixed(2) + 's' }, tr);
        var mp = mk('mpath', { href: '#' + id }, am);
        mp.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#' + id);
      }
    });

    var hg = mk('g', { 'class': 'home' }, svg);
    var hp = mk('circle', { cx: home[0], cy: home[1], r: 7, fill: '#FFD302', opacity: 0.5, 'class': 'p' }, hg);
    hp.style.animationDelay = '-.4s';
    mk('circle', { cx: home[0], cy: home[1], r: 4.6, fill: '#FFD302', stroke: '#04241A', 'stroke-width': 1.5 }, hg);
    mk('text', { x: home[0], y: home[1], dx: '0.55em', dy: '0.4em', 'class': 'dlab', fill: '#FFD302', style: 'fill:#FFD302' }, hg).textContent = 'Việt Nam';
  })();

  /* ---------- 13. Dừng hoạt hoạ khi phần đó ra khỏi màn hình ---------- */
  if (hasIO) {
    var po = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        e.target.classList.toggle('paused', !e.isIntersecting);
        if (e.target.id === 'global') {
          var w = $('#worldmap');
          if (w && w.pauseAnimations) { if (e.isIntersecting) w.unpauseAnimations(); else w.pauseAnimations(); }
        }
      });
    }, { rootMargin: '120px 0px' });
    $$('main > section, main > article, .marquee').forEach(function (s) { po.observe(s); });
  }

  /* ---------- 14. Biểu đồ chấm, bảng vàng, minh hoạ SMIL ---------- */
  $$('.units').forEach(function (u) {
    var n = parseInt(u.getAttribute('data-n'), 10) || 0, frag = doc.createDocumentFragment();
    for (var i = 0; i < n; i++) {
      var s = doc.createElement('i');
      s.style.setProperty('--i', i);
      frag.appendChild(s);
    }
    u.appendChild(frag);
  });

  $$('.bdgs').forEach(function (g) {
    var panel = doc.getElementById(g.getAttribute('data-panel'));
    if (!panel) return;
    var btns = $$('.bdg', g), pt = panel.querySelector('b'), pd = panel.querySelector('p');
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        pt.textContent = b.getAttribute('data-t');
        pd.textContent = b.getAttribute('data-d');
        panel.classList.remove('flash');
        void panel.offsetWidth;
        panel.classList.add('flash');
      });
    });
  });

  var smil = $$('svg.smil');
  if (reduce) {
    smil.forEach(function (s) { if (s.pauseAnimations) { s.setCurrentTime(3); s.pauseAnimations(); } });
  } else if (hasIO) {
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var s = e.target;
        if (!s.pauseAnimations) return;
        if (e.isIntersecting) s.unpauseAnimations(); else s.pauseAnimations();
      });
    }, { rootMargin: '60px 0px' });
    smil.forEach(function (s) { so.observe(s); });
  }

  /* ---------- 15. Nghe nhanh: trình phát âm thanh ---------- */
  $$('[data-listen]').forEach(function (box) {
    var au = box.querySelector('audio'), btn = box.querySelector('.pl-btn'), seek = box.querySelector('.pl-seek'),
        cur = box.querySelector('.pl-cur'), dur = box.querySelector('.pl-dur'), barBox = box.querySelector('.pl-bars');
    if (!au || !btn || !seek || !barBox) return;
    var bars = [];
    for (var k = 0; k < 32; k++) {
      var b = doc.createElement('i');
      b.style.setProperty('--i', k);
      b.style.setProperty('--h', (28 + (k * 37 + (k % 3) * 11) % 64) + '%');
      barBox.appendChild(b); bars.push(b);
    }
    box.classList.add('has-js');
    function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
    function sync() {
      var d = au.duration, f = (d && isFinite(d)) ? au.currentTime / d : 0;
      if (d && isFinite(d)) dur.textContent = fmt(d);
      cur.textContent = fmt(au.currentTime);
      seek.value = (f * 100).toFixed(1);
      seek.setAttribute('aria-valuetext', cur.textContent + ' / ' + dur.textContent);
      var on = Math.round(f * bars.length);
      bars.forEach(function (x, j) { x.classList.toggle('on', j < on); });
    }
    btn.addEventListener('click', function () {
      if (au.paused) { var p = au.play(); if (p && p.catch) p.catch(function () {}); } else { au.pause(); }
    });
    au.addEventListener('play', function () { box.classList.add('is-playing'); btn.setAttribute('aria-label', 'Tạm dừng đoạn âm thanh'); });
    au.addEventListener('pause', function () { box.classList.remove('is-playing'); btn.setAttribute('aria-label', 'Phát đoạn âm thanh'); });
    au.addEventListener('ended', function () { au.currentTime = 0; sync(); });
    au.addEventListener('timeupdate', sync);
    au.addEventListener('loadedmetadata', sync);
    seek.addEventListener('input', function () { if (au.duration && isFinite(au.duration)) au.currentTime = seek.value / 100 * au.duration; sync(); });
  });
})();
