const NS = 'http://www.w3.org/2000/svg';
function mk(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
const textWidth = s => [...s].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 10.5 : 6.2), 0);

// 1枚のカードのアニメーションを組み立てる小さなヘルパー
class Scene {
  constructor(svg, cmdEl) {
    this.svg = svg; this.cmdEl = cmdEl;
    this.tasks = []; this.elapsed = 0; this.startedAt = performance.now(); this.paused = false;
    svg.innerHTML = '';
    this.L = { bg: mk('g', {}, svg), ln: mk('g', {}, svg), nd: mk('g', {}, svg), top: mk('g', {}, svg) };
    cmdEl.innerHTML = '<span class="t"></span><i class="caret"></i>';
  }
  // 一時停止できるタイマー：経過時間を自前で数える
  now() { return this.paused ? this.elapsed : this.elapsed + performance.now() - this.startedAt; }
  arm(task) { task.id = setTimeout(() => { task.done = true; task.fn(); }, task.due - this.now()); }
  at(ms, fn) {
    const task = { fn, due: this.now() + ms };
    this.tasks.push(task);
    if (!this.paused) this.arm(task);
  }
  pause() {
    if (this.paused) return;
    this.elapsed = this.now(); this.paused = true;
    this.tasks.forEach(t => clearTimeout(t.id));
  }
  resume() {
    if (!this.paused) return;
    this.startedAt = performance.now(); this.paused = false;
    this.tasks.filter(t => !t.done).forEach(t => this.arm(t));
  }
  stop() { this.tasks.forEach(t => clearTimeout(t.id)); this.tasks = []; }
  pos(g, x, y) { g.x = x; g.y = y; g.style.transform = `translate(${x}px,${y}px)`; return g; }
  grp(layer, cls, x, y, hidden) {
    const g = mk('g', { class: 'fx ' + cls + (hidden ? ' hid' : '') }, this.L[layer]);
    g.inner = mk('g', { class: 'in' }, g);
    return this.pos(g, x, y);
  }
  t(parent, x, y, str, cls = '', anchor = 'middle') {
    const t = mk('text', { x, y, class: cls, 'text-anchor': anchor, 'dominant-baseline': 'central' }, parent);
    t.textContent = str; return t;
  }
  node(x, y, label, cls = 'main', o = {}) {
    const g = this.grp('nd', 'nd ' + cls, x, y, o.hidden);
    mk('circle', { r: o.r || 11 }, g.inner);
    this.t(g.inner, 0, 0.5, label, 'nl');
    return g;
  }
  text(x, y, str, cls = '', o = {}) {
    const g = this.grp('top', 'tx', x, y, o.hidden);
    this.t(g.inner, 0, 0, str, cls, o.anchor || 'middle');
    return g;
  }
  pill(x, y, str, cls = '', o = {}) {
    const g = this.grp('top', 'pl ' + cls, x, y, o.hidden);
    const w = textWidth(str) + 12;
    mk('rect', { x: -w / 2, y: -9, width: w, height: 18, rx: 9 }, g.inner);
    this.t(g.inner, 0, 0.5, str, 'pt');
    return g;
  }
  box(x, y, w, h, title, cls = '', o = {}) {
    const g = this.grp('bg', 'bx ' + cls, x, y, o.hidden);
    mk('rect', { x: 0, y: 0, width: w, height: h, rx: 8 }, g.inner);
    if (title) this.t(g.inner, w / 2, 12, title, 'bt');
    return g;
  }
  link(a, b, cls = 'main', o = {}) {
    let d;
    if (o.arc) d = `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${a.y - o.arc} ${b.x} ${b.y}`;
    else if (Math.abs(a.y - b.y) < 1) d = `M${a.x} ${a.y}L${b.x} ${b.y}`;
    else { const mx = (a.x + b.x) / 2; d = `M${a.x} ${a.y}C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`; }
    return mk('path', { d, pathLength: 1, class: 'ln ' + cls + (o.hidden ? '' : ' on') }, this.L.ln);
  }
  show(...es) { es.forEach(e => { e.classList.remove('hid', 'ghost'); e.classList.add('pop'); }); }
  hide(...es) { es.forEach(e => { e.classList.remove('ghost'); e.classList.add('hid'); }); }
  ghost(...es) { es.forEach(e => e.classList.add('ghost')); }
  draw(...ps) { ps.forEach(p => p.classList.add('on')); }
  move(g, x, y) { this.pos(g, x, y); }
  pulse(g) { g.classList.remove('pop'); g.classList.add('pulse'); }
  cmd(str) {
    const t = this.cmdEl.querySelector('.t');
    t.textContent = '';
    [...str].forEach((c, i) => this.at(i * 35, () => { t.textContent += c; }));
  }
}

// reset 3種は共通の舞台を使う
function resetBuild(s, mode) {
  s.box(8, 20, 90, 112, '履歴');
  s.box(106, 20, 80, 112, 'Stage', 'blue');
  s.box(194, 20, 80, 112, '作業', 'org');
  const c1 = s.node(35, 105, '1'), c2 = s.node(35, 62, '2', 'feat');
  const l = s.link(c1, c2);
  const head = s.pill(72, 62, 'HEAD');
  s.at(300, () => s.cmd(`git reset --${mode} HEAD~1`));
  s.at(1500, () => { s.move(head, 72, 105); s.ghost(c2, l); });

  if (mode === 'hard') {
    const a = s.pill(146, 76, '編集中', 'remote'), b = s.pill(234, 76, '編集中', 'feat');
    s.at(2100, () => s.hide(a, b));
    s.at(2500, () => { const x1 = s.text(146, 76, '✕', 'x', { hidden: 1 }), x2 = s.text(234, 76, '✕', 'x', { hidden: 1 }); s.show(x1, x2); });
    s.at(3100, () => s.show(s.text(190, 112, 'ぜんぶ消える', 'red', { hidden: 1 })));
    return;
  }
  const emptyS = s.text(146, 76, '空', 'muted'), emptyW = s.text(234, 76, '空', 'muted');
  const chipW = s.pill(35, 62, '変更', 'feat', { hidden: 1 });
  const chipS = mode === 'soft' ? s.pill(35, 62, '変更', 'remote', { hidden: 1 }) : null;
  s.at(2000, () => { s.show(chipW); if (chipS) s.show(chipS); });
  s.at(2300, () => {
    s.hide(emptyW); s.move(chipW, 234, 76);
    if (chipS) { s.hide(emptyS); s.move(chipS, 146, 76); }
  });
  s.at(3200, () => {
    s.show(s.text(234, 104, '残る', 'note', { hidden: 1 }));
    if (chipS) s.show(s.text(146, 104, '残る', 'note', { hidden: 1 }));
    else s.pulse(emptyS);
  });
}

const DEFS = [
  { name: 'merge', tag: '合流', head: '別の枝の作業を取りこむ', note: 'みんなで開発するときの定番', dur: 7000,
    build(s) {
      s.text(8, 50, 'main', 'lbl', { anchor: 'start' });
      const fl = s.text(8, 105, 'feature', 'lbl feat', { anchor: 'start', hidden: 1 });
      const n1 = s.node(65, 50, '1'), n2 = s.node(110, 50, '2'), n3 = s.node(160, 50, '3');
      s.link(n1, n2); s.link(n2, n3);
      const f1 = s.node(140, 105, 'F1', 'feat', { hidden: 1 }), f2 = s.node(190, 105, 'F2', 'feat', { hidden: 1 });
      const a = s.link(n2, f1, 'feat', { hidden: 1 }), b = s.link(f1, f2, 'feat', { hidden: 1 });
      const m = s.node(240, 50, '合流', 'done', { hidden: 1, r: 15 });
      const c = s.link(n3, m, 'main', { hidden: 1 }), d = s.link(f2, m, 'feat', { hidden: 1 });
      const head = s.pill(160, 24, 'HEAD');
      s.at(300, () => { s.cmd('git switch -c feature'); s.show(fl); });
      s.at(1300, () => { s.cmd('git commit  (×2)'); s.draw(a); s.show(f1); s.move(head, 140, 128); });
      s.at(2000, () => { s.draw(b); s.show(f2); s.move(head, 190, 128); });
      s.at(2900, () => { s.cmd('git switch main'); s.move(head, 160, 24); });
      s.at(3900, () => { s.cmd('git merge feature'); s.draw(c, d); });
      s.at(4600, () => { s.show(m); s.move(head, 240, 24); });
    } },
  { name: 'rebase', tag: '整列', head: '枝の出発点を最新に移す', note: 'まっすぐな履歴にしたいときに', dur: 6500,
    build(s) {
      s.text(8, 50, 'main', 'lbl', { anchor: 'start' });
      s.text(8, 105, 'feature', 'lbl feat', { anchor: 'start' });
      const n1 = s.node(50, 50, '1'), n2 = s.node(95, 50, '2'), n3 = s.node(140, 50, '3');
      s.link(n1, n2); s.link(n2, n3);
      const f1 = s.node(120, 105, 'F1', 'feat'), f2 = s.node(165, 105, 'F2', 'feat');
      const a = s.link(n2, f1, 'feat'), b = s.link(f1, f2, 'feat');
      const c1 = s.node(120, 105, "F1'", 'feat', { hidden: 1 }), c2 = s.node(165, 105, "F2'", 'feat', { hidden: 1 });
      const l1 = s.link(n3, { x: 190, y: 50 }, 'feat', { hidden: 1 }), l2 = s.link({ x: 190, y: 50 }, { x: 240, y: 50 }, 'feat', { hidden: 1 });
      const head = s.pill(165, 128, 'HEAD');
      s.at(300, () => s.cmd('git rebase main'));
      s.at(1200, () => s.show(c1, c2));
      s.at(1500, () => { s.move(c1, 190, 50); s.move(c2, 240, 50); s.ghost(f1, f2, a, b); s.move(head, 240, 24); });
      s.at(2400, () => s.draw(l1, l2));
      s.at(3100, () => s.show(s.text(180, 128, '一直線に！', 'note', { hidden: 1 })));
    } },
  { name: 'cherry-pick', tag: '移植', head: '欲しいコミットだけコピー', note: '修正ひとつだけ持ってきたいときに', dur: 6000,
    build(s) {
      s.text(8, 45, 'main', 'lbl', { anchor: 'start' });
      s.text(8, 105, 'feature', 'lbl feat', { anchor: 'start' });
      const n1 = s.node(50, 45, '1'), n2 = s.node(95, 45, '2'), n3 = s.node(140, 45, '3');
      s.link(n1, n2); s.link(n2, n3);
      const f1 = s.node(115, 105, 'F1', 'feat'), f2 = s.node(160, 105, 'F2', 'feat'), f3 = s.node(205, 105, 'F3', 'feat');
      s.link(n2, f1, 'feat'); s.link(f1, f2, 'feat'); s.link(f2, f3, 'feat');
      const cp = s.node(160, 105, "F2'", 'feat', { hidden: 1 });
      const l = s.link(n3, { x: 195, y: 45 }, 'feat', { hidden: 1 });
      const head = s.pill(140, 19, 'HEAD');
      s.at(300, () => s.cmd('git cherry-pick F2'));
      s.at(1100, () => { s.pulse(f2); s.ghost(f1, f3); });
      s.at(2000, () => s.show(cp));
      s.at(2200, () => s.move(cp, 195, 45));
      s.at(3000, () => { s.draw(l); s.move(head, 195, 19); });
      s.at(3600, () => s.show(s.text(240, 75, '1個だけ！', 'note', { hidden: 1 })));
    } },
  { name: 'squash', tag: '圧縮', head: '小さなコミットをひとまとめ', note: 'レビューに出す前のお片づけ', dur: 6000,
    build(s) {
      const n1 = s.node(40, 80, '1'), n2 = s.node(85, 80, '2');
      s.link(n1, n2);
      const l0 = s.link(n2, { x: 210, y: 80 }, 'feat');
      const a = s.node(140, 80, 'a', 'feat', { r: 8 }), b = s.node(175, 80, 'b', 'feat', { r: 8 }), c = s.node(210, 80, 'c', 'feat', { r: 8 });
      const p1 = s.pill(175, 50, '小さな3コミット', 'feat');
      const sq = s.node(175, 80, '1件', 'done', { hidden: 1, r: 15 });
      const l1 = s.link(n2, sq, 'done', { hidden: 1 });
      s.at(300, () => s.cmd('git rebase -i HEAD~3  # squash'));
      s.at(1600, () => { s.move(a, 175, 80); s.move(c, 175, 80); s.ghost(l0); });
      s.at(2500, () => { s.hide(a, b, c, p1, l0); s.show(sq); s.draw(l1); });
      s.at(3000, () => s.show(s.pill(175, 50, '1個に圧縮！', '', { hidden: 1 })));
    } },
  { name: 'reset', sub: '--soft', tag: '戻す', tagCls: 'warn', head: 'コミットだけ取り消す', note: 'メッセージを書き直したいときに', dur: 6000,
    build: s => resetBuild(s, 'soft') },
  { name: 'reset', sub: '--mixed', tag: '戻す', tagCls: 'warn', head: 'ステージ前の状態に戻る', note: 'コミットの分け方をやり直すときに', dur: 6000,
    build: s => resetBuild(s, 'mixed') },
  { name: 'reset', sub: '--hard', tag: '破棄', tagCls: 'red', head: '変更ごとすべて捨てる', note: 'push 前の手元だけで使う', dur: 6000,
    build: s => resetBuild(s, 'hard') },
  { name: 'revert', tag: '安全戻し', tagCls: 'warn', head: '逆の変更を重ねて取り消す', note: '共有済みの履歴でも安心', dur: 6000,
    build(s) {
      const n1 = s.node(40, 75, '1'), bug = s.node(95, 75, 'BUG', 'bug', { r: 13 }), n3 = s.node(150, 75, '3');
      s.link(n1, bug); s.link(bug, n3);
      const arc = s.link(bug, { x: 220, y: 75 }, 'done', { hidden: 1, arc: 75 });
      const r = s.node(220, 75, '打消', 'done', { hidden: 1, r: 14 });
      const l = s.link(n3, r, 'main', { hidden: 1 });
      const head = s.pill(150, 101, 'HEAD');
      s.at(300, () => s.cmd('git revert BUG'));
      s.at(1100, () => { s.pulse(bug); s.draw(arc); });
      s.at(2100, () => { s.draw(l); s.show(r); s.move(head, 220, 101); });
      s.at(2900, () => s.show(s.text(140, 124, '履歴は残したまま打ち消す', 'note', { hidden: 1 })));
    } },
  { name: 'fetch', tag: '取得のみ', tagCls: 'blue', head: '控えだけを新しくする', note: '中身を見てから取りこめる', dur: 5500,
    build(s) {
      s.box(4, 18, 272, 36, '', 'blue'); s.box(4, 60, 272, 36, ''); s.box(4, 102, 272, 34, '');
      s.text(12, 36, 'GitHub', 'lbl blue', { anchor: 'start' });
      s.text(12, 78, 'origin/main（控え）', 'lbl', { anchor: 'start' });
      s.text(12, 119, 'main（作業）', 'lbl', { anchor: 'start' });
      const row = (y, cls) => { const a = s.node(140, y, '1', cls, { r: 10 }), b = s.node(180, y, '2', cls, { r: 10 }); s.link(a, b, cls); return b; };
      const g2 = row(36, 'remote'); const o2 = row(78, 'main'); row(119, 'main');
      const nw = s.node(220, 36, '新', 'remote', { r: 10 }); s.link(g2, nw, 'remote');
      const cp = s.node(220, 36, '新', 'feat', { hidden: 1, r: 10 });
      const l = s.link(o2, { x: 220, y: 78 }, 'feat', { hidden: 1 });
      s.at(300, () => s.cmd('git fetch'));
      s.at(1100, () => s.show(cp));
      s.at(1300, () => s.move(cp, 220, 78));
      s.at(2100, () => s.draw(l));
      s.at(2800, () => s.show(s.text(235, 119, 'そのまま', 'muted', { hidden: 1 })));
    } },
  { name: 'pull', tag: '即反映', tagCls: 'blue', head: '取ってきてそのまま合流', note: '手元をすぐ最新にしたいときに', dur: 7000,
    build(s) {
      s.box(4, 18, 272, 36, '', 'blue'); s.box(4, 60, 272, 36, ''); s.box(4, 102, 272, 34, '', 'grn');
      s.text(12, 36, 'GitHub', 'lbl blue', { anchor: 'start' });
      s.text(12, 78, 'origin/main（控え）', 'lbl', { anchor: 'start' });
      s.text(12, 119, 'main（作業）', 'lbl', { anchor: 'start' });
      const row = (y, cls) => { const a = s.node(140, y, '1', cls, { r: 10 }), b = s.node(180, y, '2', cls, { r: 10 }); s.link(a, b, cls); return b; };
      const g2 = row(36, 'remote'), o2 = row(78, 'main'), m2 = row(119, 'main');
      s.link(g2, s.node(220, 36, '新', 'remote', { r: 10 }), 'remote');
      const c1 = s.node(220, 36, '新', 'feat', { hidden: 1, r: 10 });
      const l1 = s.link(o2, { x: 220, y: 78 }, 'feat', { hidden: 1 });
      const c2 = s.node(220, 78, '新', 'feat', { hidden: 1, r: 10 });
      const l2 = s.link(m2, { x: 220, y: 119 }, 'feat', { hidden: 1 });
      const head = s.pill(220, 119, 'HEAD');
      s.at(300, () => s.cmd('git pull'));
      // ① fetch：GitHub → 控え
      s.at(1200, () => { s.cmd('# ① fetch：控えへ取得'); s.show(c1); });
      s.at(1400, () => s.move(c1, 220, 78));
      s.at(2200, () => s.draw(l1));
      // ② merge：控え → main
      s.at(3000, () => { s.cmd('# ② merge：mainへ合流'); s.show(c2); s.move(head, 254, 119); });
      s.at(3200, () => s.move(c2, 220, 119));
      s.at(4000, () => s.draw(l2));
      s.at(4600, () => s.cmd('git pull = fetch + merge'));
    } },
  { name: 'stash', tag: '退避', tagCls: 'blue', head: '作業の途中を一時保管', note: '急な割りこみ作業に', dur: 7000,
    build(s) {
      s.box(8, 20, 124, 112, '作業中', 'org');
      s.box(148, 20, 124, 112, 'stash（引き出し）', 'blue');
      const a = s.pill(70, 62, '変更A', 'feat'), b = s.pill(70, 92, '変更B', 'feat');
      const clean = s.text(70, 77, 'きれい！', 'ok', { hidden: 1 });
      s.at(300, () => s.cmd('git stash'));
      s.at(1100, () => { s.move(a, 210, 62); s.move(b, 210, 92); });
      s.at(1900, () => s.show(clean));
      s.at(2700, () => s.cmd('git switch hotfix  # 急ぎ対応'));
      s.at(4300, () => s.cmd('git stash pop'));
      s.at(4900, () => { s.hide(clean); s.move(a, 70, 62); s.move(b, 70, 92); });
    } },
  { name: 'worktree', tag: '並列', tagCls: 'blue', head: '1つの履歴で作業場を増やす', note: '複数の作業を同時に進めるときに', dur: 6000,
    build(s) {
      s.box(10, 46, 72, 56, '', 'dark');
      s.text(46, 66, '.git', 'wt'); s.text(46, 86, '履歴は1つ', 'ws');
      s.box(150, 14, 122, 46, 'dir/main');
      const fb = s.box(150, 82, 122, 46, 'dir/feat-b', 'org', { hidden: 1 });
      s.link({ x: 82, y: 64 }, { x: 150, y: 37 }, 'main');
      const lb = s.link({ x: 82, y: 84 }, { x: 150, y: 105 }, 'feat', { hidden: 1 });
      const ba = s.pill(211, 42, '● 作業A', '', { hidden: 1 });
      const bb = s.pill(211, 110, '● 作業B', 'feat', { hidden: 1 });
      s.at(300, () => s.cmd('git worktree add ../feat-b feat-b'));
      s.at(1500, () => { s.draw(lb); s.show(fb); });
      s.at(2400, () => { s.show(ba, bb); ba.classList.add('blink'); bb.classList.add('blink'); });
    } },
];

// カードを生成
const grid = document.getElementById('grid');
const cards = DEFS.map(def => {
  const el = document.createElement('article');
  el.className = 'card';
  el.innerHTML = `
    <h2><span>${def.name}${def.sub ? `<small>${def.sub}</small>` : ''}</span>
      <span class="ctrls">
        <button class="ctrl pause" title="一時停止">❚❚</button>
        <button class="ctrl replay" title="最初から">↻</button>
        <span class="tag ${def.tagCls || ''}">${def.tag}</span>
      </span></h2>
    <div class="stage"><svg viewBox="0 0 280 140" role="img" aria-label="git ${def.name} の動き"></svg></div>
    <div class="cmd"></div>
    <div class="desc"><b>${def.head}</b><span>${def.note}</span></div>`;
  grid.appendChild(el);
  const card = { def, el, svg: el.querySelector('svg'), cmdEl: el.querySelector('.cmd'),
    pauseBtn: el.querySelector('.pause'), scene: null, visible: false, paused: false };
  el.querySelector('.stage').addEventListener('click', () => play(card));
  card.pauseBtn.addEventListener('click', () => setPaused(card, !card.paused));
  el.querySelector('.replay').addEventListener('click', () => play(card));
  return card;
});

function play(card) {
  if (card.scene) card.scene.stop();
  setPaused(card, false);
  const s = new Scene(card.svg, card.cmdEl);
  card.def.build(s);
  s.at(card.def.dur, () => { if (card.visible) play(card); });
  card.scene = s;
}

function setPaused(card, paused) {
  card.paused = paused;
  card.el.classList.toggle('paused', paused);
  card.pauseBtn.textContent = paused ? '▶' : '❚❚';
  card.pauseBtn.title = paused ? '再開' : '一時停止';
  if (!card.scene) return;
  if (paused) card.scene.pause();
  else if (card.visible) card.scene.resume();
}

// 画面に見えているカードだけ再生する（一時停止中のカードはそのまま）
const io = new IntersectionObserver(entries => {
  entries.forEach(e => {
    const card = cards.find(c => c.el === e.target);
    card.visible = e.isIntersecting;
    if (card.paused) return;
    if (!e.isIntersecting) { if (card.scene) card.scene.pause(); }
    else if (card.scene) card.scene.resume();
    else play(card);
  });
}, { threshold: 0.3 });
cards.forEach(c => io.observe(c.el));

document.getElementById('replayAll').addEventListener('click', () => cards.forEach(c => c.visible && play(c)));
