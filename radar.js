/* The radar in the browser (#87): one selection, shown as pentagon, grid or list.
   Hand-written, no library. It reads the data block the build puts in the home page and
   nothing else. Without this script the page is the full pentagon the build wrote.
   `arrange` repeats the one rule of radar/pentagon.py; a test compares the two. */
(function () {
  'use strict';
  var SVG = 'http://www.w3.org/2000/svg';
  var COLLAPSE = 3, SIDE = 10;
  // Colours are the custom properties of radar.css, where their values are set (#88).
  var NAVY = 'var(--radar-ink)', STEEL = 'var(--radar-muted)', PAPER = 'var(--radar-paper)';

  function h(tag, props) {
    var svg = /^(svg|g|a:svg|circle|path|text|title|line)$/.test(tag);
    var node = svg ? document.createElementNS(SVG, tag.replace(':svg', '')) : document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'text') node.textContent = props[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), props[k]);
      // A colour that is a custom property goes into the style: not every browser takes var() in an SVG attribute.
      else if ((k === 'fill' || k === 'stroke') && /^var\(/.test(props[k])) node.style.setProperty(k, props[k]);
      else if (props[k] !== null && props[k] !== undefined && props[k] !== false) node.setAttribute(k, props[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var kid = arguments[i];
      if (kid) node.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
    }
    return node;
  }
  var NAMES = {};  // the build's words for stored values (#182), filled once the data block is read
  function words(value) {
    if (NAMES[value]) return NAMES[value];
    var w = String(value || '').replace(/-/g, ' '); return w.charAt(0).toUpperCase() + w.slice(1);
  }
  function round1(v) { return Math.round(v * 10) / 10; }

  // The marks of one place, for a selection. Keep in step with `arrange` in radar/pentagon.py.
  function arrange(cell, selected, others) {
    var closed = cell.shape === 'closed';
    var on = cell.gaps.filter(function (g) { return selected ? selected[g] : !closed; });
    var off = cell.gaps.filter(function (g) { return selected && !selected[g] && !closed; });
    var items = [];
    if (off.length && others) items.push(['faint', off]);
    if (on.length + items.length > COLLAPSE) items.push(['count', on]);
    else on.forEach(function (g) { items.push(['mark', [g]]); });
    var step = items.length > 1 && items.some(function (i) { return i[0] === 'count'; }) ? 21 : 12.5;
    var places = { 1: [[0, 0]], 2: [[-0.5, 0], [0.5, 0]] }[items.length] || [[-0.6, 0.38], [0.6, 0.38], [0, -0.5]];
    return items.slice(0, places.length).map(function (item, i) {
      return { kind: item[0], gaps: item[1], area: cell.area, state: cell.state, category: cell.category, shape: cell.shape,
        x: round1(cell.x + cell.tx * places[i][0] * step + cell.rx * places[i][1] * step),
        y: round1(cell.y + cell.ty * places[i][0] * step + cell.ry * places[i][1] * step) };
    });
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { arrange: arrange }; return; }

  var root = document.querySelector('.radar');
  if (!root) return;

  // --- a regulation's or standard's page: show the business problems by the kind of citation ---------------
  var cited = [].slice.call(root.querySelectorAll('.radar-citing[data-kinds]'));
  if (cited.length > 1) {
    var kinds = {};
    cited.forEach(function (c) { c.getAttribute('data-kinds').split(' ').forEach(function (k) { if (k) kinds[k] = true; }); });
    var names = Object.keys(kinds).sort();
    if (names.length > 1) {
      var bar = h('div', { 'class': 'radar-views', role: 'group', 'aria-label': 'Kind of citation' });
      var pick = function (kind) {
        cited.forEach(function (c) { c.hidden = !!kind && c.getAttribute('data-kinds').split(' ').indexOf(kind) < 0; });
        [].forEach.call(bar.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-kind') === (kind || ''))); });
      };
      [''].concat(names).forEach(function (k) {
        bar.appendChild(h('button', { type: 'button', 'data-kind': k, 'aria-pressed': String(!k), text: k ? words(k) : 'All', onclick: function () { pick(k); } }));
      });
      cited[0].parentNode.insertBefore(bar, cited[0]);
    }
  }

  // --- the radar ---------------------------------------------------------------------------------------------
  var block = document.getElementById('radar-data');
  var figure = root.querySelector('.radar-main');
  var picture = figure && figure.querySelector('svg');
  var marks = picture && picture.querySelector('.radar-marks');
  if (!block || !marks) return;
  var D = JSON.parse(block.textContent);
  NAMES = D.names || {};
  var ink = {}; D.categories.forEach(function (c) { ink[c.code] = c.ink; });
  var categoryTitle = {}; D.categories.forEach(function (c) { categoryTitle[c.code] = c.title; });
  var stateOf = {}; D.states.forEach(function (s) { stateOf[s.state] = s; });
  var problemOf = {}; D.problems.forEach(function (p) { problemOf[p.id] = p; });
  var phone = window.matchMedia('(max-width: 600px)');
  var box = picture.getAttribute('viewBox').split(' ').map(Number);

  // The address holds the selection, so that it can be shared: #problem=BP-0000&view=grid
  var KINDS = ['problem', 'theme', 'tag', 'state', 'band', 'reference', 'q'];
  function read() {
    var st = { view: 'radar', kind: null, value: null };
    window.location.hash.replace(/^#/, '').split('&').forEach(function (part) {
      var i = part.indexOf('='); if (i < 0) return;
      var key = part.slice(0, i), value = '';
      try { value = decodeURIComponent(part.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { return; }  // a damaged address shows every gap
      if (key === 'view' && /^(radar|grid|list)$/.test(value)) st.view = value;
      else if (KINDS.indexOf(key) >= 0 && value) { st.kind = key; st.value = value; }
    });
    return st;
  }
  function go(change, replace) {
    var st = read();
    Object.keys(change).forEach(function (k) { st[k] = change[k]; });
    var parts = [];
    if (st.kind && st.value) parts.push(st.kind + '=' + encodeURIComponent(st.value));
    if (st.view !== 'radar') parts.push('view=' + st.view);
    var hash = parts.join('&');
    if (hash === window.location.hash.replace(/^#/, '')) { render(); return; }
    // While typing a search the address is replaced, so that Back does not step through the letters.
    try {
      history[replace ? 'replaceState' : 'pushState'](null, '', hash ? '#' + hash : window.location.pathname + window.location.search);
      render();
    } catch (e) { window.location.hash = hash; }  // where the history cannot be written, such as some pages opened as a file
  }

  // What a selection selects: the ids, how each relates to a business problem, and what to say above the picture.
  function selection(st) {
    if (!st.kind) return null;
    var ids = {}, rel = {}, head = { kicker: '', title: '', quote: '', link: '', linkText: '' };
    var add = function (list, how) { (list || []).forEach(function (id) { if (D.gaps[id]) { ids[id] = true; if (how) rel[id] = how; } }); };
    var contains = function (text, q) { return String(text || '').toLowerCase().indexOf(q) >= 0; };
    if (st.kind === 'problem') {
      var p = problemOf[st.value]; if (!p) return null;
      add(p.supports, 'supports'); add(p.blocks, 'blocks');
      head = { kicker: 'Business problem', title: p.t, quote: p.s, link: p.u, linkText: 'Read this business problem' };
    } else if (st.kind === 'theme') {
      var t = D.themes.filter(function (x) { return x.theme === st.value; })[0]; if (!t) return null;
      add(t.gaps); head.kicker = 'Theme'; head.title = words(t.theme); head.link = t.u; head.linkText = 'Open its page';
    } else if (st.kind === 'tag') {
      D.problems.forEach(function (p) { if ((p.tags || []).indexOf(st.value) >= 0) { add(p.blocks); add(p.supports); } });
      head.kicker = 'Subject'; head.title = words(st.value);
    } else if (st.kind === 'reference') {
      var r = D.references.filter(function (x) { return x.id === st.value; })[0]; if (!r) return null;
      add(r.gaps); head.kicker = r.kind; head.title = r.t; head.link = r.u; head.linkText = 'Open its page';
    } else if (st.kind === 'band' || st.kind === 'state') {
      Object.keys(D.gaps).forEach(function (id) {
        var s = stateOf[D.gaps[id].s];
        if (s && (st.kind === 'band' ? s.band === st.value : s.state === st.value)) ids[id] = true;
      });
      head.kicker = 'State'; head.title = st.kind === 'band' ? words(st.value) + ' gaps' : words(st.value);
    } else if (st.kind === 'q') {
      var q = st.value.toLowerCase();
      Object.keys(D.gaps).forEach(function (id) { if (contains(D.gaps[id].t, q) || contains(D.gaps[id].x, q)) ids[id] = true; });
      D.problems.forEach(function (p) { if (contains(p.t, q) || contains(p.s, q)) { add(p.blocks); add(p.supports); } });
      head.kicker = 'Search'; head.title = '“' + st.value + '”';
    }
    return { ids: ids, rel: rel, head: head, grouped: st.kind === 'problem' };
  }
  function rung(id) { return (stateOf[D.gaps[id].s] || {}).rung || 0; }
  function chosen(sel) {
    // The gaps to list: the selection, or every open gap; blocking ones first, then by category and area.
    var list = Object.keys(D.gaps).filter(function (id) { return sel ? sel.ids[id] : rung(id) > 0; });
    var num = function (id) { return parseInt(String(D.gaps[id].a || '').slice(1), 10) || 0; };
    return list.sort(function (a, b) {
      var ga = D.gaps[a], gb = D.gaps[b];
      return ((sel && sel.rel[a] === 'blocks') ? 0 : 1) - ((sel && sel.rel[b] === 'blocks') ? 0 : 1)
        || String(ga.a || '~').charAt(0).localeCompare(String(gb.a || '~').charAt(0)) || num(a) - num(b) || (a < b ? -1 : 1);
    });
  }

  // --- drawing ---
  function shape(kind, colour, size) {
    if (kind === 'cross') return h('path', { d: 'M-5 -5 L5 5 M-5 5 L5 -5', stroke: colour, 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none' });
    if (kind === 'closed') return h('circle', { r: 4.4, fill: PAPER, stroke: colour, 'stroke-width': 1.8 });
    return h('circle', { r: size || 5.2, fill: colour });
  }
  function glyph(id) {
    var g = D.gaps[id], cat = (D.areas[g.a] || {}).c;
    var kind = g.s === 'known-hard' ? 'cross' : rung(id) > 0 ? 'dot' : 'closed';
    var s = h('svg', { 'class': 'radar-glyph', width: 16, height: 16, viewBox: '-8 -8 16 16', 'aria-hidden': 'true' });
    var mark = shape(kind, ink[cat] || NAVY, 4.6);
    if (kind === 'cross') mark.setAttribute('transform', 'scale(0.88)');
    s.appendChild(mark);
    return s;
  }
  function where(id) { var g = D.gaps[id]; return [(D.areas[g.a] || {}).t, words(g.s)].filter(Boolean).join(' · '); }
  function rows(ids, sel) {
    var list = h('ul', { 'class': 'radar-gaps' }), last = null;
    ids.forEach(function (id) {
      var group = sel && sel.grouped ? (sel.rel[id] === 'blocks' ? 'Blocks it' : 'Supports it') : null;
      if (group && group !== last) { list.appendChild(h('li', { 'class': 'radar-group', text: group })); last = group; }
      list.appendChild(h('li', {}, h('a', { href: D.gaps[id].u, 'data-gap': id }, glyph(id),
        h('span', { 'class': 'radar-row' }, h('span', { 'class': 'radar-t', text: D.gaps[id].t }), h('span', { 'class': 'radar-sub', text: where(id) })))));
    });
    return list;
  }

  var popup = h('div', { 'class': 'radar-popup', role: 'status', hidden: 'hidden' });
  var hideTimer = null;
  function hide() { popup.hidden = true; }
  function later() { clearTimeout(hideTimer); hideTimer = setTimeout(hide, 180); }
  function show(mark) {
    clearTimeout(hideTimer);
    popup.textContent = '';
    var area = D.areas[mark.area] || {};
    if (mark.gaps.length === 1) {
      popup.appendChild(h('strong', { text: D.gaps[mark.gaps[0]].t }));
      popup.appendChild(h('span', { text: where(mark.gaps[0]) }));
    } else {
      popup.appendChild(h('strong', { text: area.t || mark.area }));
      popup.appendChild(h('span', { text: words(mark.state) }));
      var list = h('ul', {});
      mark.gaps.forEach(function (id) { list.appendChild(h('li', { text: D.gaps[id].t })); });
      popup.appendChild(list);
    }
    var x = (mark.x - box[0]) / box[2], y = (mark.y - box[1]) / box[3];
    popup.style.left = (x * 100).toFixed(2) + '%';
    popup.style.top = (y * 100).toFixed(2) + '%';
    popup.style.transform = 'translate(' + (x > 0.55 ? 'calc(-100% - 14px)' : '14px') + ', ' + (y > 0.6 ? 'calc(-100% - 10px)' : '10px') + ')';
    popup.hidden = false;
  }
  popup.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
  popup.addEventListener('mouseleave', later);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });

  function drawMarks(sel) {
    marks.textContent = '';
    var faint = h('g', { 'aria-hidden': 'true' });
    marks.appendChild(faint);
    var chosenAreas = {};
    D.cells.forEach(function (cell) {
      arrange(cell, sel ? sel.ids : null, true).forEach(function (m) {
        var at = 'translate(' + m.x + ' ' + m.y + ')';
        if (m.kind === 'faint') {
          var n = m.gaps.length;
          faint.appendChild(h('g', { transform: at, opacity: 0.4 }, m.shape === 'cross' && n === 1
            ? h('path', { d: 'M-3.6 -3.6 L3.6 3.6 M-3.6 3.6 L3.6 -3.6', stroke: STEEL, 'stroke-width': 1.8, 'stroke-linecap': 'round', fill: 'none' })
            : h('circle', { r: n === 1 ? 3.6 : n <= COLLAPSE ? 5 : 6.5, fill: STEEL })));
          return;
        }
        chosenAreas[m.area] = true;
        var colour = ink[m.category] || NAVY;
        var body = h('g', { transform: at }, h('circle', { r: 13, fill: PAPER, opacity: 0 }));
        if (m.kind === 'count') {
          body.appendChild(h('circle', { r: 10, fill: PAPER, stroke: colour, 'stroke-width': 2 }));
          body.appendChild(h('text', { x: 0, y: 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 10.5, 'font-weight': 700, fill: NAVY, text: String(m.gaps.length) }));
        } else body.appendChild(shape(m.shape, colour));
        var one = m.gaps.length === 1;
        var name = one ? D.gaps[m.gaps[0]].t + '. ' + where(m.gaps[0]) : m.gaps.length + ' gaps. ' + ((D.areas[m.area] || {}).t || '') + ', ' + words(m.state);
        if (phone.matches) { marks.appendChild(body); return; }  // on a phone a mark is too small to be a target
        var link = h('a:svg', { href: one ? D.gaps[m.gaps[0]].u : (D.areas[m.area] || {}).u, 'aria-label': name, 'data-gaps': m.gaps.join(' '),
          onmouseenter: function () { show(m); }, onmouseleave: later, onfocus: function () { show(m); }, onblur: later }, body);
        marks.appendChild(link);
      });
    });
    // The code of an area with a selected gap is drawn strongly.
    [].forEach.call(picture.querySelectorAll('text[data-area]'), function (t) {
      var strong = sel && chosenAreas[t.getAttribute('data-area')];
      t.setAttribute('font-weight', strong ? 700 : 600); t.style.setProperty('fill', strong ? NAVY : STEEL);
    });
  }

  // --- controls, built once ---
  var tools = h('div', { 'class': 'radar-tools' });
  var views = h('div', { 'class': 'radar-views', role: 'group', 'aria-label': 'View' });
  [['radar', 'Radar'], ['grid', 'Grid'], ['list', 'List']].forEach(function (v) {
    views.appendChild(h('button', { type: 'button', 'data-view': v[0], text: v[1], onclick: function () { go({ view: v[0] }); } }));
  });
  var selects = {};
  function chooser(kind, name, options) {
    if (!options.length) return null;
    var s = h('select', { 'aria-label': name, onchange: function () {
      var v = s.value.split('\u0001'); if (v.length === 2) { unfolded = false; go({ kind: v[0], value: v[1] }); }
    } }, h('option', { value: '', text: name }));
    options.forEach(function (o) { s.appendChild(h('option', { value: o[0] + '\u0001' + o[1], text: o[2] })); });
    selects[kind] = s;
    return s;
  }
  var tags = {};
  D.problems.forEach(function (p) { (p.tags || []).forEach(function (t) { tags[t] = true; }); });
  var bands = {};
  D.states.forEach(function (s) { if (s.rung > 0) bands[s.band] = true; });
  var search = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search in titles and statements', oninput: function () {
    var q = search.value.trim();
    if (q.length >= 2) go({ kind: 'q', value: q }, read().kind === 'q'); else if (read().kind === 'q') go({ kind: null, value: null }, true);
  } });
  var clear = h('button', { type: 'button', 'class': 'radar-clear', text: 'Show all gaps', onclick: function () { go({ kind: null, value: null }); } });
  var choose = h('div', { 'class': 'radar-choose', id: 'radar-choose' }, h('span', { 'class': 'radar-choose-label', text: 'Show the gaps of' }),
    chooser('problem', 'A business problem', D.problems.slice().sort(function (a, b) { return a.t.localeCompare(b.t); }).map(function (p) { return ['problem', p.id, p.t]; })),
    chooser('theme', 'A theme', D.themes.map(function (t) { return ['theme', t.theme, words(t.theme)]; })),
    chooser('tag', 'A subject', Object.keys(tags).sort().map(function (t) { return ['tag', t, words(t)]; })),
    chooser('state', 'A state', Object.keys(bands).sort().map(function (b) { return ['band', b, words(b) + ' gaps']; })
      .concat(D.states.map(function (s) { return ['state', s.state, words(s.state)]; }))),
    chooser('reference', 'A regulation or standard', D.references.filter(function (r) { return r.gaps.length; }).map(function (r) { return ['reference', r.id, r.t]; })),
    search, clear);
  // On a phone the five choices fold behind one button, and the active one shows as a chip that clears it (#173).
  var unfolded = false;
  var filter = h('button', { type: 'button', 'class': 'radar-filter', 'aria-controls': 'radar-choose', 'aria-expanded': 'false', text: 'Filter',
    onclick: function () { unfolded = !unfolded; render(); } });
  var chip = h('button', { type: 'button', 'class': 'radar-active', onclick: function () { go({ kind: null, value: null }); } });
  var bar = h('div', { 'class': 'radar-bar' }, views, filter, chip);
  tools.appendChild(bar); tools.appendChild(choose);
  var head = h('div', { 'class': 'radar-selection', 'aria-live': 'polite' });
  var stage = h('div', { 'class': 'radar-stage' });
  var side = h('div', { 'class': 'radar-block-list' });
  var other = h('div', { 'class': 'radar-other' });       // the grid or the list
  var sectorsList = h('div', { 'class': 'radar-sectors' }); // on a phone: the gaps per category
  figure.parentNode.insertBefore(tools, figure);
  figure.parentNode.insertBefore(head, figure);
  figure.parentNode.insertBefore(stage, figure);
  stage.appendChild(figure); stage.appendChild(side);
  stage.parentNode.insertBefore(other, stage.nextSibling);
  stage.parentNode.insertBefore(sectorsList, other);
  figure.appendChild(popup);
  var key = root.querySelector('.radar-key');
  var categoriesBlock = root.querySelector('.radar-categories');

  function grid(sel) {
    var states = D.states.filter(function (s) { return s.rung > 0 || (sel && D.cells.some(function (c) { return c.state === s.state && c.gaps.some(function (g) { return sel.ids[g]; }); })); })
      .sort(function (a, b) { return a.rung - b.rung; });
    var table = h('table', { 'class': 'radar-grid' });
    var top = h('tr', {}, h('th', { scope: 'col', text: 'Category' }));
    states.forEach(function (s) { top.appendChild(h('th', { scope: 'col', 'class': s.band === 'research' ? 'radar-research' : null, text: words(s.state) })); });
    table.appendChild(h('thead', {}, top));
    var body = h('tbody', {});
    D.categories.forEach(function (c) {
      var row = h('tr', {}, h('th', { scope: 'row' }, h('span', { 'class': 'radar-dot', style: 'background:' + c.ink }), c.code + '. ' + c.title));
      states.forEach(function (s) {
        var cell = h('td', { 'class': s.band === 'research' ? 'radar-research' : null });
        D.cells.filter(function (x) { return x.category === c.code && x.state === s.state; }).sort(function (a, b) {
          return (parseInt(a.area.slice(1), 10) || 0) - (parseInt(b.area.slice(1), 10) || 0);
        }).forEach(function (x) {
          x.gaps.forEach(function (id) {
            var on = !sel || sel.ids[id];
            if (!on && x.shape === 'closed') return;
            cell.appendChild(on ? h('a', { 'class': 'radar-chip' + (sel ? ' radar-chip-on' : ''), href: D.gaps[id].u, title: D.gaps[id].t, 'aria-label': D.gaps[id].t + ', ' + x.area }, glyph(id), x.area)
              : h('span', { 'class': 'radar-chip radar-chip-off', 'aria-hidden': 'true', text: x.area }));
          });
        });
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
    table.appendChild(body);
    return h('div', { 'class': 'radar-scroll' }, table);
  }
  function list(sel) {
    var out = h('ul', { 'class': 'radar-gaps radar-long' }), last = null;
    chosen(sel).forEach(function (id) {
      var group = sel && sel.grouped ? (sel.rel[id] === 'blocks' ? 'Blocks it' : 'Supports it') : null;
      if (group && group !== last) { out.appendChild(h('li', { 'class': 'radar-group', text: group })); last = group; }
      out.appendChild(h('li', {}, h('a', { href: D.gaps[id].u }, glyph(id), h('span', { 'class': 'radar-row' },
        h('span', { 'class': 'radar-t', text: D.gaps[id].t }), h('span', { 'class': 'radar-absence', text: D.gaps[id].x || '' }),
        h('span', { 'class': 'radar-sub', text: where(id) })))));
    });
    return out;
  }
  function perSector(sel) {
    // On a phone the five sectors are the targets, and each opens the list of its gaps.
    sectorsList.textContent = '';
    var shown = chosen(sel);
    D.categories.forEach(function (c) {
      var mine = shown.filter(function (id) { return (D.areas[D.gaps[id].a] || {}).c === c.code; }).sort(function (a, b) { return rung(a) - rung(b); });
      if (!mine.length) return;
      var areas = root.querySelector('.radar-categories a[href$="/' + c.code + '.html"]');
      var section = areas && areas.closest('section');
      var areaList = section && section.querySelector('.radar-areas');
      sectorsList.appendChild(h('details', { 'data-category': c.code }, h('summary', {}, h('span', { 'class': 'radar-dot', style: 'background:' + c.ink }), c.code + '. ' + c.title),
        rows(mine, null),
        areaList ? h('p', { 'class': 'radar-group', text: 'Capability areas' }) : null, areaList ? areaList.cloneNode(true) : null,
        areas ? h('p', {}, h('a', { href: areas.getAttribute('href'), text: 'About this category' })) : null));
    });
  }
  function sectorTargets(on) {
    [].forEach.call(picture.querySelectorAll('.radar-sector'), function (poly) {
      var wrapped = poly.parentNode.nodeName.toLowerCase() === 'a';
      var code = poly.getAttribute('data-category');
      if (on && !wrapped) {
        var link = h('a:svg', { href: '#', 'aria-label': code + '. ' + (categoryTitle[code] || '') + ': list its gaps', onclick: function (e) {
          e.preventDefault();
          [].forEach.call(sectorsList.children, function (d) { d.open = d.getAttribute('data-category') === code; if (d.open) d.scrollIntoView({ block: 'nearest' }); });
        } });
        poly.parentNode.insertBefore(link, poly); link.appendChild(poly);
      } else if (!on && wrapped) {
        var a = poly.parentNode; a.parentNode.insertBefore(poly, a); a.parentNode.removeChild(a);
      }
    });
  }

  function render() {
    var st = read(), sel = selection(st);
    if (!sel) { st.kind = null; st.value = null; }
    var small = phone.matches;
    var view = small && st.view === 'grid' ? 'list' : st.view;  // no grid on a phone
    hide();
    [].forEach.call(views.children, function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === view));
      b.hidden = small && b.getAttribute('data-view') === 'grid';
    });
    Object.keys(selects).forEach(function (k) {
      var want = st.kind === k || (k === 'state' && st.kind === 'band') ? st.kind + '\u0001' + st.value : '';
      selects[k].value = want; if (selects[k].value !== want) selects[k].value = '';
    });
    if (document.activeElement !== search) search.value = st.kind === 'q' ? st.value : '';
    clear.hidden = !sel || small;
    filter.hidden = !small;
    filter.setAttribute('aria-expanded', String(unfolded));
    choose.classList.toggle('radar-folded', small && !unfolded);
    chip.hidden = !small || !sel || st.kind === 'q';
    chip.textContent = sel ? sel.head.title + ' \u00d7' : '';
    chip.setAttribute('aria-label', sel ? 'Show all gaps instead of: ' + sel.head.title : '');

    head.textContent = '';
    if (sel) {
      head.appendChild(h('p', { 'class': 'radar-kicker', text: sel.head.kicker }));
      head.appendChild(h('h2', { text: sel.head.title }));
      if (sel.head.quote) {
        var quote = h('p', { 'class': 'radar-lead radar-statement radar-clamped', id: 'radar-quote', text: sel.head.quote });
        head.appendChild(quote);
        if (small) head.appendChild(h('button', { type: 'button', 'class': 'radar-more-button radar-rest', 'aria-controls': 'radar-quote', 'aria-expanded': 'false', text: 'Show the whole statement',
          onclick: function (e) { var open = quote.classList.toggle('radar-clamped'); e.currentTarget.setAttribute('aria-expanded', String(!open)); e.currentTarget.textContent = open ? 'Show the whole statement' : 'Show less'; } }));
      }
      if (sel.head.link) head.appendChild(h('p', {}, h('a', { 'class': 'radar-button', href: sel.head.link, text: sel.head.linkText })));
    }
    var ids = chosen(sel);
    stage.hidden = view !== 'radar';
    if (key) key.hidden = view !== 'radar';
    other.textContent = '';
    side.textContent = '';
    sectorsList.hidden = !(small && view === 'radar');
    if (categoriesBlock) categoriesBlock.hidden = small && view === 'radar';
    sectorTargets(small && view === 'radar');
    if (view === 'radar') {
      drawMarks(sel);
      if (small) perSector(sel);
      else if (sel) {
        if (!ids.length) side.appendChild(h('p', { 'class': 'radar-sub', text: st.kind === 'q' ? 'No gap has these words.' : 'No gaps recorded yet.' }));
        var first = rows(ids.slice(0, SIDE), sel);
        [].forEach.call(first.querySelectorAll('a[data-gap]'), function (a) {
          var id = a.getAttribute('data-gap');
          var lit = function (on) { var m = marks.querySelector('a[data-gaps~="' + id + '"]'); if (m) m.classList.toggle('radar-lit', on); };
          a.addEventListener('mouseenter', function () { lit(true); }); a.addEventListener('mouseleave', function () { lit(false); });
          a.addEventListener('focus', function () { lit(true); }); a.addEventListener('blur', function () { lit(false); });
        });
        side.appendChild(first);
        if (ids.length > SIDE) side.appendChild(h('button', { type: 'button', 'class': 'radar-more-button', text: 'Show all as a list', onclick: function () { go({ view: 'list' }); } }));
      }
      stage.classList.toggle('radar-stage-split', !!sel && !small);
    } else if (!ids.length) other.appendChild(h('p', { 'class': 'radar-sub', text: st.kind === 'q' ? 'No gap has these words.' : 'No gaps recorded yet.' }));
    else other.appendChild(view === 'grid' ? grid(sel) : list(sel));
  }
  window.addEventListener('hashchange', render);
  window.addEventListener('popstate', render);
  if (phone.addEventListener) phone.addEventListener('change', render); else if (phone.addListener) phone.addListener(render);
  root.classList.add('radar-live');
  render();
})();
