/* The questions page in the browser (#169; design: docs/design/2026-12-01-business-problem-finder-design.md).
   Hand-written, no library, like the home page script and under the same rules: it reads the data block the build puts in
   the page and nothing else, builds its own controls, keeps what was ticked in the address so that it can be
   shared, and sends nothing anywhere. Without this script the page is the printed card: every situation, each
   with its business problems. The script ticks, hides the situations that were not ticked, and puts the business
   problems that match most answers first. */
(function () {
  'use strict';
  var KEYS = { s: 'S', f: 'F', w: 'W' };

  function unique(list) { return list.filter(function (x, i) { return list.indexOf(x) === i; }); }

  // What the address holds, as {s: [...], f: [...], w: id or null}. Only ids of the options count: an id of
  // another group, an unknown id, a damaged percent-encoding and anything else in the address are dropped.
  function read(hash, known) {
    var st = { s: [], f: [], w: null };
    String(hash || '').replace(/^#/, '').split('&').forEach(function (part) {
      var i = part.indexOf('='); if (i < 0) return;
      var key = part.slice(0, i), value;
      if (!KEYS[key]) return;
      try { value = decodeURIComponent(part.slice(i + 1)); } catch (e) { return; }
      var ids = value.split(',').filter(function (id) { return id && known.indexOf(id) >= 0 && id.charAt(0) === KEYS[key]; });
      if (key === 'w') st.w = ids.length === 1 && ids[0] === value ? ids[0] : null;
      else st[key] = unique(ids);
    });
    return st;
  }

  function count(list, ticked) { return (list || []).filter(function (x) { return ticked.indexOf(x) >= 0; }).length; }

  // The business problems with how many of the ticked options they match: one per ticked situation the problem
  // belongs to, one per ticked fact it carries, one for the wished-for outcome. Higher first, equal scores in the
  // order given; none is left out.
  function order(problems, ticked) {
    return problems.map(function (p, i) {
      var score = count(p.s, ticked.s) + count(p.f, ticked.f) + (ticked.w && ticked.w === p.w ? 1 : 0);
      return { id: p.id, score: score, at: i };
    }).sort(function (a, b) { return b.score - a.score || a.at - b.at; })
      .map(function (r) { return { id: r.id, score: r.score }; });
  }

  // The situations to show, in their order: those ticked, or all of them when none is.
  function shown(ticked, situations) {
    return ticked.s.length ? situations.filter(function (id) { return ticked.s.indexOf(id) >= 0; }) : situations.slice();
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { read: read, order: order, shown: shown }; return; }

  var block = document.getElementById('questions-data');
  var root = document.querySelector('.radar');
  if (!block || !root) return;
  var D;
  try { D = JSON.parse(block.textContent); } catch (e) { return; }
  var found = root.querySelector('.radar-found');
  var asks = [].slice.call(root.querySelectorAll('.radar-ask[data-group]'));
  if (!found || !asks.length) return;

  var known = [];
  D.groups.forEach(function (g) { g.options.forEach(function (o) { known.push(o.id); }); });
  var problemOf = {}; D.problems.forEach(function (p) { problemOf[p.id] = p; });
  // Only the situations the build mapped have a data-id; the review site's unmapped section is left alone.
  var sections = [].slice.call(found.querySelectorAll('.radar-situation[data-id]'));
  var inputs = [];

  function el(tag, props) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'text') node.textContent = props[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), props[k]);
      else if (props[k] !== null && props[k] !== undefined && props[k] !== false) node.setAttribute(k, props[k]);
    });
    return node;
  }

  // Native controls: a checkbox where any number may be ticked, a radio button where one is.
  asks.forEach(function (ask) {
    ask.className += ' radar-asking';
    var group = ask.getAttribute('data-group'), one = ask.getAttribute('data-pick') === 'one';
    [].forEach.call(ask.querySelectorAll('.radar-options > li[data-id]'), function (li) {
      // The label is the option's text; its id stays in sight for whoever holds the printed card, but is not read out.
      var mark = li.querySelector('.radar-id'), text = li.querySelector('.radar-option'), id = li.getAttribute('data-id');
      var input = el('input', { type: one ? 'radio' : 'checkbox', name: group, value: id, onchange: change });
      var label = el('label');
      inputs.push(input);
      label.appendChild(input);
      if (mark) { mark.setAttribute('aria-hidden', 'true'); label.appendChild(mark); }
      label.appendChild(text || el('span', { text: li.textContent }));
      li.textContent = '';
      li.appendChild(label);
    });
  });
  var tools = el('div', { 'class': 'radar-tools' });
  tools.appendChild(el('p', { text: 'Tick what is true of you. The list keeps the situations you tick and puts the business problems '
    + 'that match most of your answers first. Nothing you tick leaves this page.' }));
  tools.appendChild(el('button', { type: 'button', 'class': 'radar-clear', text: 'Clear', onclick: function () { inputs.forEach(function (i) { i.checked = false; }); change(); } }));
  asks[0].parentNode.insertBefore(tools, asks[0]);  // above the questions, since it says how to answer them

  // Once something is ticked, a bar at the foot of the screen says how many business problems match and leads to
  // them, while they are out of sight below the questions (#179).
  var tally = el('span', { 'class': 'radar-found-count' });
  var bar = el('div', { 'class': 'radar-found-bar', hidden: 'hidden' });
  bar.appendChild(tally);
  bar.appendChild(el('button', { type: 'button', text: 'Show', onclick: function () { found.scrollIntoView({ block: 'start' }); } }));
  root.appendChild(bar);
  var inSight = false, matching = 0;
  function place() { bar.hidden = !matching || inSight; }
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (seen) { inSight = seen[0].isIntersecting; place(); }, { rootMargin: '0px 0px -30% 0px' }).observe(found);
  }

  function ticked() {
    var st = { s: [], f: [], w: null };
    inputs.forEach(function (i) {
      if (!i.checked) return;
      if (i.name === 'W') st.w = i.value; else st[i.name.toLowerCase()].push(i.value);
    });
    return st;
  }
  function fragment(st) {
    var parts = [];
    if (st.s.length) parts.push('s=' + st.s.join(','));
    if (st.f.length) parts.push('f=' + st.f.join(','));
    if (st.w) parts.push('w=' + st.w);
    return parts.join('&');
  }
  function change() {
    var st = ticked(), hash = fragment(st);
    if (hash !== window.location.hash.replace(/^#/, '')) {
      try { history.replaceState(null, '', hash ? '#' + hash : window.location.pathname + window.location.search); }
      catch (e) { window.location.hash = hash; }  // where the history cannot be written, such as some pages opened as a file
    }
    render(st);
  }
  function render(st) {
    var all = st.s.length + st.f.length + (st.w ? 1 : 0), hits = {};
    var show = shown(st, sections.map(function (s) { return s.getAttribute('data-id'); }));
    sections.forEach(function (section) {
      section.hidden = show.indexOf(section.getAttribute('data-id')) < 0;
      var list = section.querySelector('ul');
      if (!list) return;
      var items = [].slice.call(list.children), byId = {};
      items.forEach(function (li) { byId[li.getAttribute('data-id')] = li; });
      var mapped = items.map(function (li) { return problemOf[li.getAttribute('data-id')]; }).filter(Boolean);
      order(mapped, st).forEach(function (r) {
        var li = byId[r.id], mark = li.querySelector('.radar-score');
        list.appendChild(li);
        if (r.score > 0 && all > 0 && !section.hidden) hits[r.id] = true;
        if (r.score > 0 && all > 0) {
          if (!mark) { mark = el('span', { 'class': 'radar-score' }); (li.querySelector('.radar-card') || li).appendChild(mark); }
          mark.textContent = 'Matches ' + r.score + ' of the ' + all + ' things you ticked';
        } else if (mark) mark.parentNode.removeChild(mark);
      });
    });
    matching = Object.keys(hits).length;
    tally.textContent = matching === 1 ? '1 business problem matches' : matching + ' business problems match';
    place();
  }
  function load() {
    var st = read(window.location.hash, known);
    inputs.forEach(function (i) { i.checked = i.name === 'W' ? st.w === i.value : st[i.name.toLowerCase()].indexOf(i.value) >= 0; });
    render(st);
  }
  window.addEventListener('hashchange', load);
  load();
})();
