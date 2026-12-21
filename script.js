// The fence drawing: a proposed refund (the dot) against what the agent may commit (the box)
// inside everything the API key can do (the cube). Plain SVG, no library.
// ponytail: three.js skipped; 12 edges and a dot need ~40 lines of projection, and the same
// SVG is the no-JS and reduced-motion fallback. Swap in WebGL only if the drawing needs shading.
// Check the rules with: node redesign/js/fence.js

var LIMIT = { amount: 50, undo: 40, match: 50 }; // example limits, 0..100 on each axis

// Order follows the essays: missing evidence first, then actions that are hard to undo, then amount.
function decide(a) {
  if (a.match > LIMIT.match) return 'evidence';
  if (a.undo > LIMIT.undo) return 'undo';
  if (a.amount > LIMIT.amount) return 'amount';
  return 'commit';
}

if (typeof document === 'undefined') {
  var assert = require('assert');
  assert.equal(decide({ amount: 24, undo: 10, match: 10 }), 'commit');
  assert.equal(decide({ amount: 50, undo: 40, match: 50 }), 'commit'); // on the limit is inside
  assert.equal(decide({ amount: 24, undo: 10, match: 80 }), 'evidence');
  assert.equal(decide({ amount: 90, undo: 90, match: 80 }), 'evidence'); // evidence is asked for first
  assert.equal(decide({ amount: 80, undo: 10, match: 10 }), 'amount');
  assert.equal(decide({ amount: 24, undo: 90, match: 10 }), 'undo');
  console.log('fence rules ok');
} else (function () {
  var root = document.getElementById('fence');
  if (!root) return;
  var scene = root.querySelector('#fence-scene');
  var svg = scene.ownerSVGElement;
  var form = root.querySelector('form');
  var live = root.querySelector('#fence-live');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var yaw = -0.6, PITCH = 0.42, S = 250, CX = 270, CY = 232;
  var want = read(), dot = read();

  function read() {
    return { amount: +form.amount.value, undo: +form.undo.value, match: +form.match.value };
  }
  // x = amount, y = harder to undo (up), z = weaker match of order to customer (away)
  function P(x, y, z) {
    x -= 0.5; y -= 0.5; z -= 0.5;
    var x1 = x * Math.cos(yaw) + z * Math.sin(yaw), z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
    var y1 = y * Math.cos(PITCH) - z1 * Math.sin(PITCH);
    return (CX + S * x1).toFixed(1) + ',' + (CY - S * y1).toFixed(1);
  }
  function line(a, b, cls) {
    var p = P.apply(0, a).split(','), q = P.apply(0, b).split(',');
    return '<line class="' + cls + '" x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '"/>';
  }
  function box(w, h, d, cls) {
    var s = '', c = [[0, 0, 0], [w, 0, 0], [w, 0, d], [0, 0, d], [0, h, 0], [w, h, 0], [w, h, d], [0, h, d]];
    for (var i = 0; i < 4; i++) {
      s += line(c[i], c[(i + 1) % 4], cls) + line(c[i + 4], c[(i + 1) % 4 + 4], cls) + line(c[i], c[i + 4], cls);
    }
    return s;
  }
  function face(pts) { return '<polygon class="f-fill" points="' + pts.map(function (p) { return P.apply(0, p); }).join(' ') + '"/>'; }
  function label(t, p, anchor) {
    var q = P.apply(0, p).split(',');
    return '<text x="' + q[0] + '" y="' + q[1] + '" text-anchor="' + (anchor || 'middle') + '">' + t + '</text>';
  }
  function draw() {
    var a = LIMIT.amount / 100, u = LIMIT.undo / 100, m = LIMIT.match / 100;
    var x = dot.amount / 100, y = dot.undo / 100, z = dot.match / 100;
    var inside = decide(dot) === 'commit';
    var d = P(x, y, z).split(',');
    scene.innerHTML =
      box(1, 1, 1, 'f-key') +
      face([[0, 0, 0], [a, 0, 0], [a, 0, m], [0, 0, m]]) + face([[0, u, 0], [a, u, 0], [a, u, m], [0, u, m]]) +
      face([[a, 0, 0], [a, u, 0], [a, u, m], [a, 0, m]]) + face([[0, 0, m], [a, 0, m], [a, u, m], [0, u, m]]) +
      box(a, u, m, 'f-grant') +
      line([x, 0, z], [x, y, z], 'f-drop') + line([x, 0, z], [x, 0, 0], 'f-drop') + line([x, 0, z], [0, 0, z], 'f-drop') +
      '<circle class="f-dot' + (inside ? '' : ' f-dot--out') + '" cx="' + d[0] + '" cy="' + d[1] + '" r="8"/>' +
      label('amount', [1.06, -0.06, 0], 'middle') + label('harder to undo', [0, 1.08, 0]) + label('weaker match', [0, -0.06, 1.08]);
  }
  var TEXT = {
    commit: 'Inside every limit. Policy handles it and the agent commits the refund.',
    evidence: 'The order is not matched to the customer. The agent asks for more evidence.',
    undo: 'Hard to undo. A person decides, even when the agent sounds certain.',
    amount: 'Over the amount limit. The proposal goes to a person.'
  };
  function describe() {
    var w = read(), o = decide(w);
    form.querySelector('[data-out="amount"]').textContent = '$' + w.amount + (w.amount > LIMIT.amount ? ', over the $' + LIMIT.amount + ' limit' : ', inside the $' + LIMIT.amount + ' limit');
    form.querySelector('[data-out="match"]').textContent = w.match > LIMIT.match ? 'not matched' : 'matched';
    form.querySelector('[data-out="undo"]').textContent = w.undo > LIMIT.undo ? 'hard to undo' : 'can be undone';
    root.querySelectorAll('[data-outcome]').forEach(function (li) {
      if (li.dataset.outcome === o) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
    });
    live.textContent = 'A $' + w.amount + ' refund. ' + TEXT[o];
    svg.setAttribute('aria-label', 'Drawing of a cube with a smaller box in one corner. The dot is a $' + w.amount + ' refund. ' + TEXT[o]);
  }
  function step() {
    var far = false;
    for (var k in want) {
      var gap = want[k] - dot[k];
      if (still || Math.abs(gap) < 0.4) dot[k] = want[k]; else { dot[k] += gap * 0.22; far = true; }
    }
    draw();
    if (far) requestAnimationFrame(step);
  }
  form.addEventListener('input', function (e) {
    if (e.target.name === 'turn') { yaw = e.target.value * Math.PI / 180; draw(); return; }
    want = read(); describe(); step();
  });
  root.querySelectorAll('[data-preset]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.dataset.preset.split(',');
      form.amount.value = v[0]; form.match.value = v[1]; form.undo.value = v[2];
      want = read(); describe(); step();
    });
  });
  // Drag sideways to turn the drawing. Vertical touch still scrolls the page (touch-action: pan-y).
  var from = null;
  svg.addEventListener('pointerdown', function (e) { from = e.clientX; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', function (e) {
    if (from === null) return;
    yaw = Math.max(-1.4, Math.min(1.4, yaw + (e.clientX - from) * 0.008)); from = e.clientX;
    form.turn.value = Math.round(yaw * 180 / Math.PI); draw();
  });
  svg.addEventListener('pointerup', function () { from = null; });
  svg.addEventListener('pointercancel', function () { from = null; });

  form.hidden = false;
  root.classList.add('is-live');
  describe(); draw();
})();
