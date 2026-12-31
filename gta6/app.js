// The GTA 6 page: what is worked out from stats.csv, then what draws it.
// dash.js loads the file and calls everything here. The words that never change are in index.html.
(() => {
const digits = (d) => { const f = new Intl.NumberFormat('en-US', {minimumFractionDigits: d, maximumFractionDigits: d}); return (n) => f.format(n); };
const most = (rows, fn) => rows.length ? Math.max(...rows.map(fn)) : 0;
const steps = (from, to, by) => { const out = []; for (let n = from; n < to; n += by) out.push(n); return out; };

dash.calc('tape', {
  inputs: ['stats'],
  title: 'Totals by player',
  description: 'Each player\'s totals, with Jason and Lucia added together where the game lists them apart.',
  fn: (stats) => {
    const hours = (t) => { const p = String(t || '0:0:0').split(':').map(Number); return p[0] + p[1] / 60 + p[2] / 3600; };
    const row = (k) => stats.find((r) => r.key === k) || {};
    const total = (k, who) => {
      const r = row(k), t = r[who + '_total'];
      return t !== null && t !== undefined && t !== '' ? Number(t) : Number(r[who + '_jason'] || 0) + Number(r[who + '_lucia'] || 0);
    };
    const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
    const make = (key, label, unit, f) => ({key, label, unit, phill: f('phill'), player2: f('player2')});
    return [
      make('story_completion', 'Story finished', 'percent', (w) => total('story_completion', w)),
      make('hours', 'Hours played', 'trim', (w) => round(hours(row('time_played')[w + '_total']), 1)),
      make('earned', 'Money earned', 'usd', (w) => total('money_earned', w)),
      make('spent', 'Money spent', 'usd', (w) => total('money_spent', w)),
      make('saved', 'Put in Family Savings', 'usd', (w) => total('savings_deposits', w)),
      make('stolen', 'Vehicles stolen', 'count', (w) => total('vehicles_stolen', w)),
      make('wanted', 'Times wanted', 'count', (w) => total('times_wanted', w)),
      make('arrests', 'Arrests', 'count', (w) => total('arrests', w)),
      make('robberies', 'Robberies', 'count', (w) => total('robberies', w)),
      make('clean', 'Clean robberies', 'count', (w) => total('clean_robberies', w)),
      make('cops', 'Cops downed', 'count', (w) => total('cops_killed', w) + total('cops_incapacitated', w)),
      make('civilians', 'Civilians downed', 'count', (w) => total('civilians_killed', w) + total('civilians_incapacitated', w)),
      make('animals', 'Animals killed', 'count', (w) => total('animals_killed', w)),
      make('deaths', 'Deaths', 'count', (w) => total('deaths', w)),
      make('hands', 'Minutes holding hands', 'dec1', (w) => round(hours(row('time_holding_hands')[w + '_total']) * 60, 1)),
    ];
  },
});

dash.calc('per_hour', {
  inputs: ['stats'],
  title: 'Rates per hour played',
  description: 'Each count divided by hours played, for each player and for each character. Raw counts sit beside the rates.',
  fn: (stats) => {
    const hours = (t) => { const p = String(t || '0:0:0').split(':').map(Number); return p[0] + p[1] / 60 + p[2] / 3600; };
    const row = (k) => stats.find((r) => r.key === k) || {};
    const filled = (v) => v !== null && v !== undefined && v !== '';
    const num = (k, col, unit) => { const v = row(k)[col]; return !filled(v) ? null : unit === 'min' ? hours(v) * 60 : Number(v); };
    const sum = (keys, col, unit) => keys.reduce((s, k) => s + (num(k, col, unit) || 0), 0);
    const defs = [
      ['cops', 'Cops downed', 'dec1', ['cops_killed', 'cops_incapacitated']],
      ['civilians', 'Civilians downed', 'dec1', ['civilians_killed', 'civilians_incapacitated']],
      ['stolen', 'Vehicles stolen', 'dec1', ['vehicles_stolen']],
      ['wanted', 'Times wanted', 'dec1', ['times_wanted']],
      ['fenced', 'Money from fenced vehicles', 'usd', ['vehicles_fenced']],
      ['earned', 'Money earned', 'usd', ['money_earned']],
      ['deaths', 'Deaths', 'dec1', ['deaths']],
      ['combat', 'Minutes in combat', 'min', ['time_in_combat']],
    ];
    return defs.map(([metric, label, unit, keys]) => {
      const out = {metric, label, unit};
      for (const who of ['phill', 'player2']) {
        const split = keys.every((k) => filled(row(k)[who + '_jason']));
        for (const part of ['jason', 'lucia', 'total']) {
          const raw = part === 'total' && split
            ? sum(keys, who + '_jason', unit) + sum(keys, who + '_lucia', unit)
            : sum(keys, who + '_' + part, unit);
          const h = hours(row('time_played')[who + '_' + part]);
          out[who + '_' + part + '_raw'] = Math.round(raw * 10) / 10;
          out[who + '_' + part + '_hours'] = Math.round(h * 10) / 10;
          out[who + '_' + part] = h > 0 ? Math.round(raw / h * (unit === 'usd' ? 1 : 10)) / (unit === 'usd' ? 1 : 10) : 0;
        }
      }
      return out;
    });
  },
});

dash.calc('lucia_vs_jason', {
  inputs: ['stats'],
  title: 'Lucia compared with Jason',
  description: 'How Lucia\'s cops downed per hour compares with Jason\'s, and the share of each one\'s time spent in combat.',
  fn: (stats) => {
    const hours = (t) => { const p = String(t || '0:0:0').split(':').map(Number); return p[0] + p[1] / 60 + p[2] / 3600; };
    const row = (k) => stats.find((r) => r.key === k) || {};
    const round1 = (n) => Math.round(n * 10) / 10;
    return ['phill', 'player2'].map((who) => {
      const at = (c) => {
        const h = hours(row('time_played')[who + c]);
        const cops = Number(row('cops_killed')[who + c] || 0) + Number(row('cops_incapacitated')[who + c] || 0);
        return {rate: h > 0 ? cops / h : 0, combat: h > 0 ? 100 * hours(row('time_in_combat')[who + c]) / h : 0};
      };
      const j = at('_jason'), l = at('_lucia');
      return {player: who, cop_ratio: j.rate > 0 ? round1(l.rate / j.rate) : 0, jason_combat_pct: round1(j.combat), lucia_combat_pct: round1(l.combat)};
    });
  },
});

dash.calc('income', {
  inputs: ['stats'],
  title: 'Income by source',
  description: 'Money made by source. Found, looted and mugged are added together, and what the itemized lines leave out of the total is its own row.',
  fn: (stats) => {
    const v = (k, who) => Number((stats.find((r) => r.key === k) || {})[who + '_total'] || 0);
    const groups = [
      ['tasks', 'Task rewards', ['task_rewards']], ['vehicles', 'Fenced vehicles', ['vehicles_fenced']],
      ['jewelry', 'Fenced jewelry', ['jewelry_fenced']], ['bills', 'Fenced marked bills', ['marked_bills_fenced']],
      ['robbery', 'Robbery take', ['robbery_take']], ['narcotics', 'Fenced narcotics', ['narcotics_fenced']],
      ['interest', 'Family Savings interest', ['savings_interest']],
      ['collectibles', 'Collectibles sold', ['collectibles_sold']],
      ['found', 'Found, looted or mugged', ['found_in_world', 'looting', 'muggings']],
    ];
    const rows = groups.map(([key, label, keys]) => ({key, label,
      phill: keys.reduce((s, k) => s + v(k, 'phill'), 0), player2: keys.reduce((s, k) => s + v(k, 'player2'), 0)}));
    rows.sort((a, b) => (b.phill + b.player2) - (a.phill + a.player2));
    const rest = {key: 'other', label: 'Not itemized'};
    for (const who of ['phill', 'player2']) rest[who] = v('money_earned', who) - rows.reduce((s, r) => s + r[who], 0);
    rows.push(rest);
    for (const r of rows) for (const who of ['phill', 'player2']) {
      const t = v('money_earned', who);
      r[who + '_share'] = t > 0 ? Math.round(100 * r[who] / t) : 0;
    }
    return rows;
  },
});

dash.calc('deaths', {
  inputs: ['stats'],
  title: 'Deaths by cause',
  description: 'Deaths by cause, with the ones the game counts but gives no cause for in their own row.',
  fn: (stats) => {
    const v = (k, who) => Number((stats.find((r) => r.key === k) || {})[who + '_total'] || 0);
    const rows = [['combat', 'Combat'], ['traffic', 'Traffic'], ['explosion', 'Explosion'], ['falling', 'Falling'], ['fire', 'Fire'], ['drowning', 'Drowning']]
      .map(([key, label]) => ({key, label, phill: v('death_' + key, 'phill'), player2: v('death_' + key, 'player2')}));
    const rest = {key: 'other', label: 'No cause listed'};
    for (const who of ['phill', 'player2']) rest[who] = v('deaths', who) - rows.reduce((s, r) => s + r[who], 0);
    return [...rows, rest];
  },
});

// Formatting
const F = {
  usd: (n) => '$' + digits(0)(n),
  count: digits(0),
  dec1: (n) => n === 0 ? '0' : digits(1)(n),
  min: (n) => n === 0 ? '0' : digits(1)(n),
  trim: (n) => digits(1)(n).replace(/\.0$/, ''),
  percent: (n) => digits(1)(n).replace(/\.0$/, '') + '%',
  feet: (n) => digits(0)(n) + ' ft',
};
const has = (v) => v !== null && v !== undefined && v !== '';
const show = (v, unit) => !has(v) ? '—' : F[unit] ? F[unit](Number(v)) : String(v);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const mark = (n, source, field, where) => { n.dataset.source = source; n.dataset.field = field; n.dataset.where = where; return n; };
const NS = 'http://www.w3.org/2000/svg';
const COLORS = {'g6-p': 'var(--aqua)', 'g6-e': 'var(--orange)', 'g6-j': 'var(--gold)', 'g6-l': 'var(--pink)'};
// A picture from the page's own symbols
const pic = (id, cls) => {
  const s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
  const from = document.getElementById('g6-' + id);
  if (from) s.setAttribute('viewBox', from.getAttribute('viewBox'));
  s.setAttribute('aria-hidden', 'true');
  if (cls) s.setAttribute('class', cls);
  u.setAttribute('href', '#g6-' + id); s.append(u);
  return s;
};
const inkOf = (s, who) => { s.style.color = COLORS[who] || ''; return s; };

// One value inside a sentence
dash.draw('v', (n) => {
  const g = dash.data(n.dataset.source);
  const i = (n.dataset.where || '').indexOf('=');
  const col = n.dataset.where.slice(0, i), val = n.dataset.where.slice(i + 1);
  const r = g.status === 'ok' && g.data ? g.data.find((d) => String(d[col]) === val) : null;
  n.textContent = r ? show(r[n.dataset.field], n.dataset.unit) : '—';
});

// The banner behind the plane
dash.draw('tow', (n) => {
  const g = dash.data('tape');
  const r = g.status === 'ok' && g.data ? g.data.find((d) => d.key === 'story_completion') : null;
  const h = g.status === 'ok' && g.data ? g.data.find((d) => d.key === 'hours') : null;
  n.textContent = !r || !h ? '' : !(h.player2 > 0) ? 'Paging Estefania' : r.phill === r.player2 ? 'Dead heat' : (r.phill > r.player2 ? 'Phill' : 'Estefania') + ' leads';
  n.style.visibility = n.textContent ? '' : 'hidden';
});

// The race down the causeway
const raced = new WeakSet();
dash.draw('run', (n) => {
  const g = dash.data('tape'), who = n.dataset.player;
  const r = g.status === 'ok' && g.data ? g.data.find((d) => d.key === 'story_completion') : null;
  const car = inkOf(pic(who === 'phill' ? 'ute' : 'drop'), who === 'phill' ? 'g6-p' : 'g6-e');
  const fill = el('div', 'g6-fill');
  n.replaceChildren(fill, car);
  const cap = car.getBoundingClientRect().width || 100;
  n.style.setProperty('--cap', cap + 'px');
  n.style.setProperty('--v', r ? Math.min(1, r[who] / 100) : 0);
  if (r && !raced.has(n)) { raced.add(n); n.classList.add('g6-first'); setTimeout(() => n.classList.remove('g6-first'), 2200); }
});

// Guard: placeholder, failure, or rows
function rowsOf(n, id) {
  const g = dash.data(id);
  if (g.status === 'loading') return null;
  n.classList.remove('dash-skeleton');
  if (g.status === 'error') { n.replaceChildren(el('p', 'g6-fail', 'The stats file didn\'t load, so there\'s nothing to draw here.')); return null; }
  return g.status === 'ok' && g.data ? g.data : null;
}

// Tooltip kept inside its chart. Mouse hovers; a tap toggles.
function tips(n, items) {
  const tip = el('div', 'g6-tip'); tip.hidden = true; n.append(tip);
  let open = null;
  const put = (node, lines) => {
    tip.replaceChildren(...lines.map((t) => el('div', '', t)));
    tip.hidden = false;
    const box = n.getBoundingClientRect(), b = node.getBoundingClientRect();
    const w = tip.offsetWidth, left = b.left - box.left, right = b.right - box.left, top = b.top - box.top;
    const above = top - tip.offsetHeight - 6;
    let x = left + b.width / 2 - w / 2, y = above;
    // No room above: open beside it, or below when it fills the chart's width
    if (above < 0) {
      if (right + 8 + w <= box.width) { x = right + 8; y = top; }
      else if (left - 8 - w >= 0) { x = left - 8 - w; y = top; }
      else y = b.bottom - box.top + 6;
    }
    tip.style.left = Math.max(0, Math.min(box.width - w, x)) + 'px';
    tip.style.top = y + 'px';
  };
  const away = () => { tip.hidden = true; open = null; };
  for (const [node, lines] of items) {
    node.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') put(node, lines); });
    node.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') away(); });
    node.addEventListener('click', () => { if (open === node) away(); else { put(node, lines); open = node; } });
  }
}

const PLAYERS = [['phill', 'Phill', 'g6-p'], ['player2', 'Estefania', 'g6-e']];

// Paired bars. own = each row scaled to itself. before and after are the scene's art: a fixed size on every bar, outside its measured length.
function bars(n, rows, o) {
  const wrap = el('div', 'g6-rows'), items = [];
  // One width for every value, so every bar in a chart has the same full length
  wrap.style.setProperty('--val', rows.some((r) => (o.unit || r.unit) === 'usd') ? '70px' : '42px');
  const top = most(rows, (r) => most(o.series, (s) => Number(r[s[0]]))) || 0;
  for (const r of rows) {
    const row = el('div', 'g6-row'), lab = el('div', 'g6-row-lab');
    if (o.icon) lab.append(pic(o.icon(r)));
    lab.append(el('span', '', r[o.label]));
    row.append(lab);
    const max = o.own ? most(o.series, (s) => Number(r[s[0]])) || 0 : top;
    for (const [field, name, cls] of o.series) {
      const v = Number(r[field]) || 0;
      const line = el('div', 'g6-line ' + cls), track = el('div', 'g6-track'), fill = el('div', 'g6-fill' + (v > 0 ? '' : ' g6-nil'));
      fill.style.setProperty('--v', max > 0 && v > 0 ? v / max : 0);
      const parts = o.art ? o.art(v, cls) : [];
      if (parts[0]) track.append(parts[0]);
      track.append(fill);
      if (parts[1]) track.append(parts[1]);
      line.append(el('span', 'g6-line-name', name), track,
        mark(el('span', 'g6-line-val', show(v, o.unit || r.unit)), o.source, field, o.key + '=' + r[o.key]));
      row.append(line);
    }
    wrap.append(row);
    items.push([row, o.tip(r)]);
  }
  n.replaceChildren(wrap);
  tips(n, items);
}

const rawText = (r, f) => {
  const v = r[f + '_raw'];
  const t = r.unit === 'usd' ? F.usd(v) : r.unit === 'min' ? F.dec1(v) + ' min' : F.count(v);
  return t + ' in ' + F.trim(r[f + '_hours']) + ' hours';
};

dash.draw('hourly', (n) => {
  const d = rowsOf(n, 'per_hour'); if (!d) return;
  bars(n, d.filter((r) => r.metric !== 'fenced'), {
    source: 'per_hour', key: 'metric', label: 'label', own: true, icon: (r) => 'i-' + r.metric,
    series: PLAYERS.map(([k, name, c]) => [k + '_total', name, c]),
    tip: (r) => PLAYERS.map(([k, name]) => name + ': ' + rawText(r, k + '_total')),
  });
});

dash.draw('chars', (n) => {
  const d = rowsOf(n, 'per_hour'); if (!d) return;
  const who = n.dataset.player;
  bars(n, d.filter((r) => !['deaths', 'earned'].includes(r.metric)), {
    source: 'per_hour', key: 'metric', label: 'label', own: true, icon: (r) => 'i-' + r.metric,
    series: [[who + '_jason', 'Jason', 'g6-j'], [who + '_lucia', 'Lucia', 'g6-l']],
    art: (v, c) => [null, inkOf(pic(c === 'g6-j' ? 'airboat' : 'speedboat', 'g6-cap'), c)],
    tip: (r) => [['jason', 'Jason'], ['lucia', 'Lucia']].map(([k, name]) => name + ': ' + rawText(r, who + '_' + k)),
  });
});

const traffic = (v, c) => [null, inkOf(pic(c === 'g6-p' ? 'ute' : 'drop', 'g6-cap'), c)];
dash.draw('theft', (n) => {
  const d = rowsOf(n, 'stats'); if (!d) return;
  bars(n, ['theft_hotwired', 'theft_slim_jim', 'theft_jacked', 'theft_break_in'].map((k) => d.find((r) => r.key === k)).filter(Boolean), {
    source: 'stats', key: 'key', label: 'stat', unit: 'count', art: traffic,
    series: PLAYERS.map(([k, name, c]) => [k + '_total', name, c]),
    tip: (r) => PLAYERS.map(([k, name]) => name + ': ' + F.count(r[k + '_total'])),
  });
});

dash.draw('income', (n) => {
  const d = rowsOf(n, 'income'); if (!d) return;
  bars(n, d, {
    source: 'income', key: 'key', label: 'label', unit: 'usd', series: PLAYERS,
    tip: (r) => PLAYERS.map(([k, name]) => name + ': ' + F.usd(r[k]) + ', ' + r[k + '_share'] + '% of all earned'),
  });
});

dash.draw('deaths', (n) => {
  const d = rowsOf(n, 'deaths'); if (!d) return;
  bars(n, d, {
    source: 'deaths', key: 'key', label: 'label', unit: 'count', series: PLAYERS,
    art: (v, c) => v > 0 ? [inkOf(pic('tail', 'g6-tail'), c), inkOf(pic('snout', 'g6-snout'), c)] : [null, inkOf(pic('lurk', 'g6-lurk'), c)],
    tip: (r) => PLAYERS.map(([k, name]) => name + ': ' + F.count(r[k])),
  });
});

// Wanted levels as palms: the trunk grows with the count, on a stump and crown that are the same size on every tree
dash.draw('stars', (n) => {
  const d = rowsOf(n, 'stats'); if (!d) return;
  const rows = [1, 2, 3, 4, 5].map((s) => d.find((r) => r.key === 'evaded_' + s)).filter(Boolean);
  const max = most(rows, (r) => Math.max(r.phill_total, r.player2_total)) || 1;
  const wrap = el('div', 'g6-grove'), items = [];
  const crown = Math.min(150, n.clientWidth / 10 * 1.7), tall = n.clientWidth > 700 ? 320 : 230, per = 120 / crown;
  wrap.style.setProperty('--crown', crown + 'px');
  for (const r of rows) {
    const s = Number(r.key.slice(-1)), clump = el('div', 'g6-clump');
    for (const [k, , c] of PLAYERS) {
      const v = Number(r[k + '_total']) || 0, tree = el('div', 'g6-tree');
      tree.append(mark(el('b', '', F.count(v)), 'stats', k + '_total', 'key=' + r.key));
      if (v > 0) {
        const h = 36 + tall * per * v / max, svg = document.createElementNS(NS, 'svg'), trunk = document.createElementNS(NS, 'path'), rings = document.createElementNS(NS, 'path'), top = document.createElementNS(NS, 'use');
        svg.setAttribute('viewBox', '0 0 120 ' + (46 + h)); svg.setAttribute('aria-hidden', 'true'); svg.style.color = COLORS[c];
        const y = 46 + h;
        trunk.setAttribute('d', `M50 ${y}Q50 ${46 + h / 2} 56 46h8Q62 ${46 + h / 2} 70 ${y}z`); trunk.setAttribute('fill', COLORS[c]);
        rings.setAttribute('d', steps(60, y - 4, 13).map((t) => `M53 ${t}q7 4 13 0`).join('')); rings.setAttribute('fill', 'none'); rings.setAttribute('stroke', '#15246a'); rings.setAttribute('stroke-width', '2.5'); rings.setAttribute('opacity', '.6');
        top.setAttribute('href', '#g6-crown'); top.setAttribute('width', 120); top.setAttribute('height', 84);
        trunk.style.fill = COLORS[c];
        svg.append(trunk, rings, top); tree.append(svg);
      } else { const s0 = inkOf(pic('sprout'), c); s0.style.width = Math.min(110, crown) + 'px'; tree.append(s0); }
      clump.append(tree);
    }
    const stars = el('div', 'g6-stars');
    stars.append(el('span', 'g6-sr', s + '-star'), ...steps(0, s, 1).map(() => pic('star')));
    clump.append(stars);
    wrap.append(clump);
    items.push([clump, [s + '-star levels shaken', ...PLAYERS.map(([k, name]) => name + ': ' + F.count(r[k + '_total']))]]);
  }
  n.replaceChildren(wrap);
  tips(n, items);
});

// Favorites as postcards
const CARDS = {
  fav_radio: ['radio', '#ff9a3c'], fav_weapon: ['target', '#0b7f8c'], fav_land: ['ute', '#f4567a', '#2ee6e0'], fav_watercraft: ['speedboat', '#0a93a8', '#ffd84d'],
  fav_aircraft: ['plane', '#6a43c8', '#fff3d6'], fav_exercise: ['barbell', '#f4567a'], fav_food: ['bar', '#0b7f8c'], fav_drink: ['shake', '#6a43c8'], fav_alcohol: ['colada', '#0a93a8'], fav_gun_shop: ['shop', '#ff9a3c'],
};
dash.draw('favorites', (n) => {
  const d = rowsOf(n, 'stats'); if (!d) return;
  n.replaceChildren(...d.filter((r) => CARDS[r.key]).map((r) => {
    const [art, back, ink] = CARDS[r.key], card = el('article', 'g6-post'), top = el('div', 'g6-pic'), img = pic(art);
    top.style.background = back; if (ink) img.style.color = ink; top.append(img);
    const lines = PLAYERS.map(([k, name]) => { const p = el('p'), v = mark(el('b', '', show(r[k + '_total'], 'text')), 'stats', k + '_total', 'key=' + r.key); p.append(name + ': ', v); return p; });
    card.append(top, el('h3', '', r.stat), ...lines);
    return card;
  }));
});

// Tables
function body(n, id, cols, make) {
  const g = dash.data(id);
  if (g.status === 'loading') return;
  if (g.status !== 'ok' || !g.data) {
    const tr = el('tr'), td = el('td', 'g6-fail', g.status === 'error' ? 'The stats file didn\'t load.' : '—');
    td.colSpan = cols; tr.append(td); n.replaceChildren(tr); return;
  }
  n.replaceChildren(...make(g.data));
}
const tr = (key, cells) => { const t = el('tr'); if (key) t.dataset.key = key; cells.forEach(([text, cls]) => t.append(el('td', cls || '', text))); return t; };

dash.draw('tape', (n) => body(n, 'tape', 3, (d) =>
  d.filter((r) => r.key !== 'story_completion').map((r) => tr(r.key, [[r.label], [show(r.phill, r.unit)], [show(r.player2, r.unit)]]))));

dash.draw('full', (n) => body(n, 'stats', 7, (d) => {
  const out = []; let sec = null;
  for (const r of d) {
    if (r.section !== sec) { sec = r.section; const g = tr(null, [[sec]]); g.className = 'g6-group'; g.firstChild.colSpan = 7; out.push(g); }
    out.push(tr(r.key, [[r.stat + (has(r.out_of) ? ' (of ' + F.count(r.out_of) + ')' : '')],
      ...['phill_jason', 'phill_lucia', 'phill_total', 'player2_jason', 'player2_lucia', 'player2_total'].map((c) => [show(r[c], r.unit)])]));
  }
  return out;
}));

// Which opening sentence fits, and table placeholders
dash.onData(() => {
  const g = dash.data('tape');
  if (g.status === 'loading') return;
  document.querySelectorAll('.g6-table.dash-skeleton').forEach((t) => t.classList.remove('dash-skeleton'));
  const r = g.status === 'ok' && g.data ? g.data.find((x) => x.key === 'hours') : null;
  const both = !!(r && r.player2 > 0);
  document.querySelectorAll('[data-g6-when]').forEach((p) => { p.hidden = (p.dataset.g6When === 'both') !== both; });
});
window.addEventListener('beforeprint', () => document.querySelectorAll('.g6-menu').forEach((x) => { x.open = true; }));
})();
