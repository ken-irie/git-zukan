// 流派コーナーのアニメーション：1段ずつ左から右へ、線が伸びてコミットが現れる
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ROW_MS = 2200, HOLD_MS = 3500;
  // 各カードの段の区切り（SVG内のy座標）
  const ROW_ENDS = [[125, 290, 400, Infinity], [125, 230, Infinity]];

  const flows = [...document.querySelectorAll('.flows .card:not(.pc)')].map((el, i) => {
    const rows = ROW_ENDS[i];
    const svg = el.querySelector('svg');
    const total = rows.length * ROW_MS + HOLD_MS;
    const parts = [...svg.querySelectorAll('path[class^="l-"], circle, line.arr, text')]
      .filter(e => !(e.tagName === 'text' && (e.classList.contains('th') || +e.getAttribute('x') < 200)));
    const boxes = parts.map(e => e.getBBox());
    const left = Math.min(...boxes.map(b => b.x));
    const span = Math.max(...boxes.map(b => b.x + b.width)) - left;

    const anims = parts.map((e, k) => {
      const b = boxes[k];
      const row = rows.findIndex(end => b.y + b.height / 2 < end);
      const at = x => (row * ROW_MS + (x - left) / span * ROW_MS * 0.9) / total;
      let from, to, start, end;
      if (e.tagName === 'path') {
        e.setAttribute('pathLength', 1);
        e.style.strokeDasharray = 1;
        from = { strokeDashoffset: 1, opacity: 0 };
        to = { strokeDashoffset: 0, opacity: 1 };
        start = at(b.x); end = at(b.x + b.width);
      } else {
        const isDot = e.tagName === 'circle';
        if (isDot) { e.style.transformBox = 'fill-box'; e.style.transformOrigin = 'center'; }
        from = isDot ? { opacity: 0, transform: 'scale(0)' } : { opacity: 0 };
        to = isDot ? { opacity: 1, transform: 'scale(1)' } : { opacity: 1 };
        start = at(b.x + b.width / 2); end = start + 250 / total;
      }
      const a = e.animate(
        [{ ...from, offset: 0 }, { ...from, offset: start }, { ...to, offset: end }, { ...to, offset: 1 }],
        { duration: total, iterations: Infinity });
      a.pause();
      return a;
    });

    const tag = el.querySelector('h2 .tag');
    const ctrls = document.createElement('span');
    ctrls.className = 'ctrls';
    ctrls.innerHTML = '<button class="ctrl pause" title="一時停止">❚❚</button><button class="ctrl replay" title="最初から">↻</button>';
    tag.replaceWith(ctrls);
    ctrls.appendChild(tag);

    const flow = { el, anims, visible: false, paused: false, pauseBtn: ctrls.querySelector('.pause') };
    flow.pauseBtn.addEventListener('click', () => setPaused(flow, !flow.paused));
    ctrls.querySelector('.replay').addEventListener('click', () => restart(flow));
    el.querySelector('.fig').addEventListener('click', () => restart(flow));
    return flow;
  });

  function update(flow) {
    flow.anims.forEach(a => (flow.visible && !flow.paused ? a.play() : a.pause()));
  }
  function setPaused(flow, paused) {
    flow.paused = paused;
    flow.el.classList.toggle('paused', paused);
    flow.pauseBtn.textContent = paused ? '▶' : '❚❚';
    flow.pauseBtn.title = paused ? '再開' : '一時停止';
    update(flow);
  }
  function restart(flow) {
    flow.anims.forEach(a => { a.currentTime = 0; });
    setPaused(flow, false);
  }

  const io = new IntersectionObserver(entries => entries.forEach(e => {
    const flow = flows.find(f => f.el === e.target);
    flow.visible = e.isIntersecting;
    update(flow);
  }), { threshold: 0.2 });
  flows.forEach(f => io.observe(f.el));

  document.getElementById('replayAll').addEventListener('click', () => flows.forEach(restart));
})();
