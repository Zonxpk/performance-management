const assert = require('node:assert');
const PAY = require('./pay.js');
const { nat, som } = PAY.PEOPLE;
const withTeamwork = score => nat.years[2025].dims.map(d => d.name === 'Teamwork' ? { ...d, final: score } : d);
const pick = r => [r.pct, r.raise, r.bonus, r.promotion.text];

assert.deepEqual(pick(PAY.recommend(nat, 2025)), [84, 7, 1.2, 'Close the teamwork gap first']);
assert.deepEqual(pick(PAY.recommend(nat, 2025, withTeamwork(2.7))), [79, 4, 1, 'Not yet'], 'a lower teamwork score drops a band');
assert.deepEqual(pick(PAY.recommend(som, 2025)), [61, 0, 0.5, 'Not yet'], 'falling and outside the top quarter gets the bottom of the band');
assert.deepEqual(pick(PAY.recommend(nat, 2024)), [77, 4, 1, 'Not yet']);
assert.deepEqual(pick(PAY.recommend(som, 2024)), [65, 3, 1, 'Not yet']);
assert.deepEqual(nat.years[2025].dims.map(d => PAY.gap(d)?.key), ['strong', 'blind', 'modest', 'split']);
console.log('pay rules ok');
