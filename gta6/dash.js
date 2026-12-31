// A small data layer for this page. It loads stats.csv once, works out the calcs on demand,
// and redraws every [data-draw] element when the data arrives or the page changes width.
window.dash = (() => {
  const source = {status: 'loading', data: []};
  const calcs = {}, done = {}, draws = [], watchers = [];

  // Handles quoted cells. An empty cell is null.
  function parse(text) {
    const rows = [[]]; let cell = '', quoted = false;
    const push = () => { rows[rows.length - 1].push(cell === '' ? null : cell); cell = ''; };
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else if (c === '"') quoted = true;
      else if (c === ',') push();
      else if (c === '\n') { push(); rows.push([]); }
      else if (c !== '\r') cell += c;
    }
    if (cell !== '' || rows[rows.length - 1].length) push(); else rows.pop();
    const [head, ...body] = rows;
    return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? null])));
  }

  function data(id) {
    if (id === 'stats') return source;
    const c = calcs[id];
    if (!c) return {status: 'missing', data: null};
    if (source.status !== 'ok') return {status: source.status, data: null};
    if (!done[id]) done[id] = {status: 'ok', data: c.fn(...c.inputs.map((i) => data(i).data))};
    return done[id];
  }
  const run = ([name, fn]) => document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => { if (!el.closest('[hidden]')) fn(el); });
  const redraw = () => { watchers.forEach((fn) => fn()); draws.forEach(run); };

  let width = document.documentElement.clientWidth, queued = 0;
  new ResizeObserver(() => {
    const w = document.documentElement.clientWidth;
    if (w === width) return;
    width = w; cancelAnimationFrame(queued); queued = requestAnimationFrame(redraw);
  }).observe(document.documentElement);

  fetch('stats.csv', {cache: 'no-cache'})
    .then((r) => { if (!r.ok) throw new Error('stats.csv: ' + r.status); return r.text(); })
    .then((t) => { source.data = parse(t); source.status = 'ok'; })
    .catch((e) => { source.status = 'error'; console.error(e); })
    .then(redraw);

  return {
    data,
    calc: (id, c) => { calcs[id] = c; },
    draw: (name, fn) => { const d = [name, fn]; draws.push(d); run(d); },
    onData: (fn) => { watchers.push(fn); fn(); },
  };
})();
