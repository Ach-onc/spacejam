// Words and buttons on top of the world.
import { LEVELS } from './map.js'; import { PAINTS } from './ship.js'; import * as store from './store.js';
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), len = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, num = n => Math.round(n).toLocaleString('en-US');
export class UI {
  constructor(root) {
    this.root = root; root.innerHTML = `
    <div id="press">Press anything</div>
    <main id="menu" hidden><div id="songs" role="listbox" aria-label="Songs"></div><div id="row"><button id="go" class="candy">Play</button><div id="levels" role="radiogroup" aria-label="Difficulty"></div></div><p id="note"></p></main>
    <div id="tools" hidden><div id="paints" role="radiogroup" aria-label="Ship paint"></div><button id="gear" class="plain">Settings</button></div>
    <div id="hud" hidden><div id="bar"><i></i></div><div id="score">0</div><div id="combo"><b></b><span></span></div><div id="shield"><i></i></div><div id="say"></div></div>
    <div id="tip" hidden></div><div id="count"></div>
    <section id="pause" class="panel" hidden><h2>Paused</h2><button data-a="resume" class="candy">Keep flying</button><button data-a="retry" class="plain">Start over</button><button data-a="quit" class="plain">Back to menu</button></section>
    <section id="over" class="panel" hidden></section>
    <section id="settings" class="panel" hidden><h2>Settings</h2>
      <label>Music <input type="range" id="vm" min="0" max="100"></label><label>Effects <input type="range" id="vf" min="0" max="100"></label><label>Steering <input type="range" id="sens" min="60" max="160"></label><label>Screen shake <input type="range" id="shake" min="0" max="100"></label>
      <label>Sound delay <output id="offv"></output><input type="range" id="off" min="-150" max="250" step="5"></label><p class="small">If bubbles pop before you hear the beat, move this right. Bluetooth headphones usually need it.</p>
      <div class="seg" id="quality" role="radiogroup" aria-label="Graphics"></div><button data-a="close" class="candy">Done</button></section>
    <div id="drop" hidden>Drop your song</div><input type="file" id="file" accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.opus" multiple hidden>`;
    this.$ = id => root.querySelector('#' + id); this.on = {}; root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) this.on[b.dataset.a]?.(b); }); this.sayT = 0; this.last = {};
    const L = this.$('levels'); for (const k in LEVELS) L.append(h(`<button role="radio" data-a="level" data-k="${k}">${LEVELS[k].name}</button>`)); const P = this.$('paints'); PAINTS.forEach((p, i) => P.append(h(`<button role="radio" data-a="paint" data-k="${i}" title="${p.name}" aria-label="${p.name}" style="--a:${p.wing};--b:${p.hull}"></button>`))); const Q = this.$('quality'); for (const [k, n] of [['auto', 'Auto'], ['high', 'High'], ['mid', 'Medium'], ['low', 'Low']]) Q.append(h(`<button role="radio" data-a="quality" data-k="${k}">${n}</button>`));
    this.$('go').dataset.a = 'go'; this.$('gear').dataset.a = 'gear';
  }
  vis(id, v) { this.$(id).hidden = !v; }
  pick(id, k) { for (const b of this.$(id).children) b.setAttribute('aria-checked', b.dataset.k === String(k)); }
  clear() { for (const i of ['menu', 'tools', 'hud', 'pause', 'over', 'settings', 'tip', 'press']) this.vis(i, false); this.count(0); this.root.classList.remove('flying'); }
  menu() { this.clear(); this.vis('menu', true); this.vis('tools', true); }
  songs(list, cur, best) {
    const S = this.$('songs'); S.innerHTML = ''; list.forEach((e, i) => { const b = best(e), n = h(`<div class="song" role="option" aria-selected="${i === cur}" data-a="song" data-i="${i}"><b>${esc(e.title)}</b><span>${e.info ? `${len(e.info.sec)}<i></i>${Math.round(e.info.bpm)} bpm` : 'New'}${b ? `<i></i><em>${b.rank}</em> ${num(b.score)}` : ''}</span>${e.mine ? '<button class="x" data-a="remove" data-i="' + i + '" aria-label="Remove ' + esc(e.title) + '">Remove</button>' : ''}</div>`); S.append(n); });
    S.append(h('<button class="add" data-a="add">Add your own song</button>')); S.children[cur]?.scrollIntoView({ block: 'nearest' });
  }
  note(t, bad) { const n = this.$('note'); n.textContent = t || ''; n.classList.toggle('bad', !!bad); }
  busy(k) { const g = this.$('go'); g.classList.toggle('busy', k !== null); g.style.setProperty('--k', k ?? 0); g.textContent = k === null ? 'Play' : 'Listening'; }
  play(g) { this.clear(); this.root.classList.add('flying'); this.vis('hud', true); this.vis('shield', LEVELS[g.level].mortal); this.last = {}; this.$('say').textContent = ''; const n = store.get('plays', 0); if (n < 3 && !g.auto) { this.tip('Fly into the bubbles. Follow the ribbons.'); this.tipLeft = 5; } store.set('plays', n + 1); this.glassTip = n < 3; }
  tip(t) { this.vis('tip', !!t); this.$('tip').innerHTML = t || ''; }
  hud(g) {
    const r = g.run, L = this.last, set = (k, v, f) => { if (L[k] !== v) { L[k] = v; f(v); } };
    L.shown = (L.shown || 0) + (r.score - (L.shown || 0)) * .25; if (r.score - L.shown < 3) L.shown = r.score; set('score', Math.round(L.shown), v => { this.$('score').textContent = num(v); });
    set('combo', r.combo, v => { const c = this.$('combo'); c.classList.toggle('on', v > 3); c.firstChild.textContent = v; c.lastChild.textContent = `×${g.mult()}`; c.classList.remove('hit'); if (v) { void c.offsetWidth; c.classList.add('hit'); } });
    set('shield', Math.round(r.shield), v => { const s = this.$('shield'); s.firstChild.style.width = Math.max(0, v) + '%'; s.classList.toggle('low', v < 34); }); set('bar', Math.round(Math.max(0, g.t) / g.song.duration * 1000), v => { this.$('bar').firstChild.style.width = v / 10 + '%'; });
    if (this.tipLeft > 0 && g.t > 2.5) { this.tipLeft = 0; this.tip(''); } if (this.glassTip) { const o = g.map.items.find(o => o.kind === 'glass' && !o.done && o.t > g.t); if (o && o.t - g.t < 2.6) { if (!this.gt) { this.gt = o; this.tip('Glass! Press <kbd>Space</kbd> or click when the ring closes'); } } else if (this.gt) { this.gt = null; this.tip(''); } }
  }
  say(t, big, bad) { const s = this.$('say'); s.textContent = t; s.className = ''; void s.offsetWidth; s.className = 'show' + (big ? ' big' : '') + (bad ? ' bad' : ''); }
  count(n) { const c = this.$('count'), t = n > 0 ? String(n) : ''; if (c.textContent !== t) { c.textContent = t; c.className = ''; void c.offsetWidth; c.className = t ? 'show' : ''; } }
  pause(v) { this.vis('pause', v); this.root.classList.toggle('flying', !v); if (v) this.$('pause').querySelector('button').focus(); }
  results(g, r) { this.clear(); const o = this.$('over'); o.innerHTML = `${r.done ? `<div class="rank" data-r="${r.rank[0]}">${r.rank}</div>` : `<h2>Shield's gone</h2><p class="small">You got ${Math.round(r.at * 100)}% of the way through.</p>`}<div class="big">${num(r.score)}</div>${r.record ? `<p class="new">${r.prev ? `New best, up ${num(r.score - r.prev.score)}` : 'First score on this one'}</p>` : r.prev ? `<p class="small">Your best is ${num(r.prev.score)}</p>` : ''}
      <dl><dt>Accuracy</dt><dd>${(r.acc * 100).toFixed(1)}%</dd><dt>Longest streak</dt><dd>${r.best}</dd><dt>Dead centre</dt><dd>${r.perfect}</dd><dt>Missed</dt><dd>${r.miss}</dd>${r.crash ? `<dt>Crashes</dt><dd>${r.crash}</dd>` : ''}</dl><button data-a="retry" class="candy">Fly it again</button><button data-a="quit" class="plain">Pick another song</button>`; setTimeout(() => { if (g.state === 'over') { this.vis('over', true); o.querySelector('button').focus({ preventScroll: true }); } }, g.sim ? 0 : 1100); }
}
