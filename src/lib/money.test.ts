import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPaise,
  formatPaiseCompact,
  formatSignedPaise,
  rupeesToPaise,
} from './money';

test('formatPaise formats Indian rupee lakhs and paise accurately', () => {
  assert.equal(formatPaise(45000), '₹450.00');
  assert.equal(formatPaise(18500000), '₹1,85,000.00');
  assert.equal(formatPaise(0), '₹0.00');
  assert.equal(formatPaise(1250050, false), '₹12,501');
});

test('formatSignedPaise respects credit and debit directions', () => {
  assert.equal(formatSignedPaise(45000, 'credit'), '+₹450.00');
  assert.equal(formatSignedPaise(45000, 'debit'), '−₹450.00');
  assert.equal(formatSignedPaise(-100000), '−₹1,000.00');
});

test('formatPaiseCompact handles K, L, and Cr thresholds', () => {
  assert.equal(formatPaiseCompact(500000), '₹5.0K');
  assert.equal(formatPaiseCompact(18500000), '₹1.85 L');
  assert.equal(formatPaiseCompact(1250000000), '₹1.25 Cr');
});

test('rupeesToPaise converts decimal strings to integer paise without float error', () => {
  assert.equal(rupeesToPaise('19.99'), 1999);
  assert.equal(rupeesToPaise('₹1,250.50'), 125050);
  assert.equal(rupeesToPaise('450'), 45000);
  assert.ok(Number.isNaN(rupeesToPaise('abc')));
});
