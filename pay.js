// People, scores and pay rules. Everything here is invented sample data.
const PAY = (() => {
  const VIEWS = [
    { key: 'self', label: 'Self', color: '#8B5CF6' },
    { key: 'manager', label: 'Manager', color: '#F59E0B' },
    { key: 'peer', label: 'Peers', color: '#10B981' },
    { key: 'org', label: 'Company', color: '#64748B' },
  ];

  const dim = (name, weight, final, [self, manager, peer, org], topics, comment) =>
    ({ name, weight, final, views: { self, manager, peer, org }, topics, comment });

  const PEOPLE = {
    nat: {
      name: 'Nat W.', role: 'UX Designer', team: 'Product', tenure: '2 years 6 months', firstYear: { year: 2023, pct: 72 },
      years: {
        2024: {
          dims: [
            dim('Delivery', 30, 4.3, [4.4, 4.2, 4.2, 4.3], [['On time and complete', 15, [4, 4, 4, 4]], ['Quality against the standard', 15, [5, 4, 4, 5]]], 'Manager: “Delivery keeps getting better.”'),
            dim('Teamwork', 25, 3.2, [4.5, 2.8, 3.0, 3.0], [['Talking with other teams', 13, [5, 3, 3, 3]], ['Listening and responding', 12, [4, 3, 3, 3]]], 'Still open from the year before.'),
            dim('Ownership', 25, 4.0, [3.0, 4.1, 4.1, 4.0], [['Sees work through to the end', 13, [3, 4, 4, 4]], ['Fixes things without being asked', 12, [3, 4, 4, 4]]], 'Nat scores lower than the team does.'),
            dim('Craft', 20, 3.9, [3.8, 4.2, 3.4, 3.9], [['UX and design systems', 12, [4, 4, 3, 4]], ['New tools and methods', 8, [4, 4, 4, 4]]], 'Steady progress.'),
          ],
          group: { label: '28 UX and design people', percentile: 38, spread: [3, 6, 12, 5, 2], at: 2 },
        },
        2025: {
          dims: [
            dim('Delivery', 30, 4.6, [4.6, 4.5, 4.4, 4.6], [['On time and complete', 15, [5, 5, 4, 5]], ['Quality against the standard', 15, [4, 4, 5, 4]]], 'Manager: “Steady, high quality work all year.”'),
            dim('Teamwork', 25, 3.6, [4.7, 3.1, 3.2, 3.3], [['Talking with other teams', 13, [5, 3, 3, 3]], ['Listening and responding', 12, [4, 3, 3, 4]]], 'Peer: “Good work, but some decisions are made without asking the team.”'),
            dim('Ownership', 25, 4.3, [3.2, 4.4, 4.4, 4.3], [['Sees work through to the end', 13, [3, 5, 4, 4]], ['Fixes things without being asked', 12, [3, 4, 5, 4]]], 'Manager: “Owns the work completely, and scores it too low.”'),
            dim('Craft', 20, 4.2, [4.0, 4.6, 3.5, 4.1], [['UX and design systems', 12, [4, 5, 3, 4]], ['New tools and methods', 8, [4, 4, 4, 4]]], 'Manager and peers disagree. Agree on the standard first.'),
          ],
          group: { label: '28 UX and design people', percentile: 22, spread: [2, 5, 11, 7, 3], at: 3 },
        },
      },
    },
    som: {
      name: 'Som T.', role: 'Frontend Developer', team: 'Web', tenure: '1 year 2 months', firstYear: { year: 2023, pct: 68 },
      years: {
        2024: {
          dims: [
            dim('Delivery', 30, 3.0, [3.8, 2.9, 2.9, 3.0], [['On time and complete', 15, [4, 3, 3, 3]], ['Quality against the standard', 15, [4, 3, 3, 3]]], 'Som scores higher than the team does.'),
            dim('Teamwork', 25, 3.5, [3.6, 3.5, 3.4, 3.5], [['Talking with other teams', 13, [4, 3, 3, 4]], ['Listening and responding', 12, [3, 4, 3, 3]]], 'Fine for now.'),
            dim('Ownership', 25, 2.9, [3.0, 2.9, 2.8, 2.9], [['Sees work through to the end', 13, [3, 3, 3, 3]], ['Fixes things without being asked', 12, [3, 3, 2, 3]]], 'Needs work.'),
            dim('Craft', 20, 3.7, [3.6, 4.0, 3.2, 3.7], [['Frontend skills', 12, [4, 4, 3, 4]], ['New tools and methods', 8, [3, 4, 3, 3]]], 'Good basics.'),
          ],
          group: { label: '24 engineers', percentile: 60, spread: [2, 8, 9, 4, 1], at: 1 },
        },
        2025: {
          dims: [
            dim('Delivery', 30, 2.8, [4.0, 2.6, 2.7, 2.8], [['On time and complete', 15, [4, 2, 3, 3]], ['Quality against the standard', 15, [4, 3, 2, 3]]], 'Manager: “Work is often late, and the self score is far above the result.”'),
            dim('Teamwork', 25, 3.4, [3.5, 3.4, 3.3, 3.4], [['Talking with other teams', 13, [4, 3, 3, 3]], ['Listening and responding', 12, [3, 4, 3, 4]]], 'Peer: “Works well enough with the team.”'),
            dim('Ownership', 25, 2.5, [2.6, 2.5, 2.4, 2.5], [['Sees work through to the end', 13, [3, 2, 2, 3]], ['Fixes things without being asked', 12, [2, 3, 3, 2]]], 'Manager: “Needs reminders to finish. This comes first.”'),
            dim('Craft', 20, 3.6, [3.5, 4.2, 2.8, 3.5], [['Frontend skills', 12, [4, 4, 3, 4]], ['New tools and methods', 8, [3, 4, 3, 3]]], 'Manager and peers disagree by a lot.'),
          ],
          group: { label: '24 engineers', percentile: 82, spread: [2, 9, 10, 5, 2], at: 1 },
        },
      },
    },
  };

  const BANDS = [
    { key: 'excellent', from: 90, label: 'Excellent', raise: [8, 10], bonus: 1.5 },
    { key: 'above', from: 80, label: 'Above target', raise: [5, 7], bonus: 1.2 },
    { key: 'on', from: 65, label: 'On target', raise: [3, 4], bonus: 1 },
    { key: 'below', from: 0, label: 'Below target', raise: [0, 2], bonus: 0.5 },
  ];

  const round1 = n => Math.round(n * 10) / 10;
  const overall = dims => Math.round(dims.reduce((sum, d) => sum + d.final * d.weight, 0) / dims.reduce((sum, d) => sum + d.weight, 0) * 20);
  const bandOf = pct => BANDS.find(b => pct >= b.from);
  const others = d => (d.views.manager + d.views.peer + d.views.org) / 3;

  function gap(d) {
    const { self, manager, peer, org } = d.views, rest = others(d), all = [self, manager, peer, org];
    if (self - rest >= 1) return { key: 'blind', label: 'Possible blind spot', why: `Self score ${round1(self)}, everyone else ${round1(rest)}.` };
    if (rest - self >= 1) return { key: 'modest', label: 'Better than they think', why: `Self score ${round1(self)}, everyone else ${round1(rest)}.` };
    if (Math.abs(manager - peer) >= 1) return { key: 'split', label: 'Reviewers disagree', why: `Manager ${round1(manager)}, peers ${round1(peer)}.` };
    if (rest >= 4 && Math.max(...all) - Math.min(...all) <= 0.8) return { key: 'strong', label: 'Clear strength', why: 'High scores from everyone.' };
    return null;
  }

  // Scores by year up to `year`. The year under review uses `dims`, so an edited score moves the trend too.
  function trend(person, year, dims) {
    return [person.firstYear, ...Object.keys(person.years).map(Number).filter(y => y <= year)
      .map(y => ({ year: y, pct: overall(y === year ? dims : person.years[y].dims) }))];
  }

  function recommend(person, year, dims = person.years[year].dims) {
    const pct = overall(dims), band = bandOf(pct), points = trend(person, year, dims);
    const change = points.at(-1).pct - points[0].pct, direction = change >= 4 ? 'up' : change <= -4 ? 'down' : 'flat';
    const { percentile } = person.years[year].group;
    const raise = band.raise[direction !== 'up' && percentile > 25 ? 0 : 1];
    const blind = dims.find(d => gap(d)?.key === 'blind');
    let promotion = { ready: 'no', text: 'Not yet' };
    if (band.key === 'excellent' && direction === 'up' && percentile <= 25) promotion = { ready: 'yes', text: 'Ready' };
    else if (['excellent', 'above'].includes(band.key) && direction === 'up')
      promotion = { ready: 'soon', text: blind ? `Close the ${blind.name.toLowerCase()} gap first` : 'Prepare within 6 months' };
    return { pct, band, direction, percentile, raise, bonus: band.bonus, promotion };
  }

  const TREND_TEXT = { up: 'and rising', down: 'and falling', flat: 'and steady' };
  const reason = (person, r) => `${person.name} scored ${r.pct}%, ${r.band.label.toLowerCase()} ${TREND_TEXT[r.direction]}, in the top ${r.percentile}% of the group. That points to a ${r.raise}% raise and a bonus of ${r.bonus.toFixed(1)} times target.`;

  return { VIEWS, PEOPLE, BANDS, round1, overall, bandOf, others, gap, trend, recommend, reason };
})();
if (typeof module !== 'undefined') module.exports = PAY;
