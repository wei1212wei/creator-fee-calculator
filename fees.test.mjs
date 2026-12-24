import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLATFORMS,
  calculatePlatformPayout,
  compareAllPlatforms,
  solveRequiredPrice,
  buildMarkdownFeeTable
} from './fees.js';

test('calculatePlatformPayout accurately computes micro-product ($5) and standard ($19) net payouts', () => {
  const gumroad = PLATFORMS.find((p) => p.id === 'gumroad-direct');
  const p5 = calculatePlatformPayout(gumroad, { priceUsd: 5, monthlyUnits: 100, intlBuyerPct: 0 });
  // fee = 5 * 0.129 + 0.80 = 0.645 + 0.80 = 1.445 -> 1.45; net = 3.555 -> 3.56; actualFeePct = 28.9%
  assert.equal(p5.feePerSale, 1.45);
  assert.equal(p5.netPerSale, 3.56);
  assert.equal(p5.actualFeePct, 28.9);

  const paddle = PLATFORMS.find((p) => p.id === 'paddle');
  const pad19 = calculatePlatformPayout(paddle, { priceUsd: 19, monthlyUnits: 50, intlBuyerPct: 50 });
  // fee = 19 * 0.05 + 0.50 = 1.45; net = 17.55; monthlyNet = 877.50
  assert.equal(pad19.feePerSale, 1.45);
  assert.equal(pad19.netPerSale, 17.55);
  assert.equal(pad19.monthlyNet, 877.5);
});

test('compareAllPlatforms identifies lowest-fee MoR and builds clean Markdown table', () => {
  const { rows, bestMorId } = compareAllPlatforms({ priceUsd: 29, monthlyUnits: 40, intlBuyerPct: 0 });
  assert.equal(rows.length, PLATFORMS.length);
  assert.equal(bestMorId, 'polar'); // 4% + $0.40 beats 5% + $0.50 when domestic

  const md = buildMarkdownFeeTable(rows, { priceUsd: 29, monthlyUnits: 40, intlBuyerPct: 0 });
  assert.ok(md.includes('| Gumroad (Direct Sale) |'));
  assert.ok(md.includes('| Lemon Squeezy |'));
  assert.ok(md.includes('| Paddle |'));
});

test('solveRequiredPrice accurately back-calculates list price for desired net take-home', () => {
  const paddle = PLATFORMS.find((p) => p.id === 'paddle');
  // targetNet = 10 -> (10 + 0.50) / 0.95 = 11.0526 -> 11.05
  const req = solveRequiredPrice(paddle, { targetNetUsd: 10, intlBuyerPct: 0 });
  assert.equal(req, 11.05);
  const check = calculatePlatformPayout(paddle, { priceUsd: req, monthlyUnits: 1, intlBuyerPct: 0 });
  assert.ok(Math.abs(check.netPerSale - 10) <= 0.01);
});
