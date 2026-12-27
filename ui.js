// Drawing shared by the home page and the demo. The rules live in pay.js.
const UI = (() => {
  const at = score => (score - 1) / 4;
  const LOGO = '<svg width="24" height="24" aria-hidden="true"><rect y="4" width="24" height="5" rx="2.5" fill="#cbd5e1"/><rect y="15" width="24" height="5" rx="2.5" fill="#cbd5e1"/><circle cx="17" cy="6.5" r="5" fill="#2563EB"/><circle cx="7" cy="17.5" r="5" fill="#0F172A"/></svg>';

  function dimRow(d, i, { live = false, hidden = [] } = {}) {
    const seen = [];
    const dots = PAY.VIEWS.filter(v => !hidden.includes(v.key)).map(v => {
      const score = d.views[v.key], up = seen.includes(score);
      seen.push(score);
      return `<i class="dot${up ? ' up' : ''}" style="--at:${at(score)};--c:${v.color}"></i>`;
    }).join('');
    const spoken = PAY.VIEWS.map(v => `${v.label} ${d.views[v.key].toFixed(1)}`).join(', ');
    return `<div class="dim${live ? ' live' : ''}"><div class="label"><b>${d.name}</b><small>${d.weight}% of the score</small></div>
      <div class="track" title="${spoken}">${dots}${live
        ? `<input type="range" min="1" max="5" step="0.1" value="${d.final}" data-dim="${i}" aria-label="${d.name} final score. ${spoken}"><span class="tip" style="--at:${at(d.final)}"></span>`
        : `<span class="sr">${spoken}</span>`}</div>
      <output>${d.final.toFixed(1)}</output></div>`;
  }

  const resultHTML = `<p>Suggested raise</p><div class="big" data-r="raise"></div><div class="scale" aria-hidden="true"><i></i></div><p data-r="band"></p>
    <dl class="facts"><div><dt>Bonus</dt><dd data-r="bonus"></dd></div><div><dt>Promotion</dt><dd data-r="promotion"></dd></div></dl>`;

  function showResult(root, r) {
    const text = { raise: `${r.raise}%`, band: `${r.pct}% overall, ${r.band.label.toLowerCase()}`, bonus: `${r.bonus.toFixed(1)}× target`, promotion: r.promotion.text };
    for (const [key, value] of Object.entries(text)) root.querySelector(`[data-r=${key}]`).textContent = value;
    root.querySelector('.scale i').style.left = `${Math.max(0, r.pct - 50) * 2}%`;
  }
  return { at, LOGO, dimRow, resultHTML, showResult };
})();
