import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankPlatforms } from '../../src/lib/discovery/rank.ts';
import { parseDiscoveryRequest } from '../../src/lib/discovery/request.ts';
import type { Catalog, Platform, TaxonomyItem } from '../../src/lib/discovery/types.ts';

const labels = (id: string) => ({ en: id, uk: id, de: id });
const taxonomy: TaxonomyItem[] = [
  { kind: 'action', id: 'give', labels: labels('give'), journey: 'pass-it-on' },
  { kind: 'action', id: 'donate', labels: labels('donate'), journey: 'pass-it-on' },
  { kind: 'action', id: 'receive', labels: labels('receive'), journey: 'find-it' },
  { kind: 'category', id: 'kids', labels: labels('kids'), journey: null },
  { kind: 'category', id: 'fashion', labels: labels('fashion'), journey: null },
  { kind: 'location', id: 'munich', labels: labels('munich'), journey: null },
  { kind: 'language', id: 'uk', labels: labels('uk'), journey: null },
  { kind: 'language', id: 'de', labels: labels('de'), journey: null },
  { kind: 'type', id: 'telegram', labels: labels('telegram'), journey: null },
];

const platform = (overrides: Partial<Platform>): Platform => ({
  id: 'p1', name: 'P1', type: 'telegram', destination: 'https://example.org/a', descriptions: labels('P1'),
  verification: 'verified', lastCheckedAt: '2026-12-01T00:00:00Z', rankAdjustment: 0,
  importMetadata: null,
  coverage: [{ location: 'munich', direct: true }], languages: ['uk'],
  capabilities: [{ action: 'give', category: 'kids', destination: null }], restrictions: [], ...overrides,
});

const request = { journey: 'pass-it-on' as const, actions: ['give'], categories: ['kids'], location: 'munich', languages: ['uk'], locale: 'en' as const };
const catalog = (platforms: Platform[], weights = { category: 4, locality: 3, language: 2, verification: 1 }): Catalog => ({ weights, platforms, taxonomy });

test('rejects an action from the wrong journey', () => {
  assert.equal(parseDiscoveryRequest({ ...request, actions: ['receive'] }, taxonomy).ok, false);
});

test('empty multi-selects default to every enabled category and language', () => {
  const result = parseDiscoveryRequest({ ...request, categories: [], languages: [] }, taxonomy);
  assert.deepEqual(result, {
    ok: true,
    value: { ...request, categories: ['kids', 'fashion'], languages: ['uk', 'de'] },
  });
});

test('explicit invalid multi-select values are still rejected', () => {
  assert.equal(parseDiscoveryRequest({ ...request, categories: ['unknown'] }, taxonomy).ok, false);
  assert.equal(parseDiscoveryRequest({ ...request, languages: ['uk', 'uk'] }, taxonomy).ok, false);
});

test('excludes platforms without matching action or category', () => {
  const wrongAction = platform({ id: 'a', capabilities: [{ action: 'donate', category: 'kids', destination: null }] });
  const wrongCategory = platform({ id: 'b', capabilities: [{ action: 'give', category: 'fashion', destination: null }] });
  const eligible = platform({ id: 'c' });
  assert.deepEqual(rankPlatforms(request, catalog([wrongAction, wrongCategory, eligible])).map(r => r.platform.id), ['c']);
});

test('excludes destinations outside the requested location', () => {
  const elsewhere = platform({ id: 'a', coverage: [{ location: 'berlin', direct: true }] });
  assert.deepEqual(rankPlatforms(request, catalog([elsewhere])), []);
});

test('a hard restriction overrides the highest language score', () => {
  const blocked = platform({ id: 'blocked', languages: ['uk', 'de'], restrictions: [{ action: 'give', category: 'kids', impact: 'exclude', subtypeNote: null, explanations: labels('No kids clothes') }] });
  const allowed = platform({ id: 'allowed', languages: [] });
  assert.deepEqual(rankPlatforms(request, catalog([blocked, allowed])).map(r => r.platform.id), ['allowed']);
});

test('a subtype note discloses instead of excluding', () => {
  const disclosed = platform({ id: 'disclosed', restrictions: [{ action: 'give', category: 'kids', impact: 'disclose', subtypeNote: 'no shoes', explanations: labels('No kids shoes') }] });
  const ranked = rankPlatforms(request, catalog([disclosed]));
  assert.deepEqual(ranked.map(r => r.platform.id), ['disclosed']);
  assert.equal(ranked[0].applicableRestrictions.length, 1);
});

test('a matching language ranks higher but a mismatch stays eligible', () => {
  const matched = platform({ id: 'a', languages: ['uk'] });
  const unmatched = platform({ id: 'b', languages: ['de'] });
  assert.deepEqual(rankPlatforms(request, catalog([unmatched, matched])).map(r => r.platform.id), ['a', 'b']);
});

test('weights change rank without changing eligibility', () => {
  const local = platform({ id: 'a', rankAdjustment: 0.4, languages: [] });
  const ranked = rankPlatforms({ ...request, categories: ['kids', 'fashion'] }, catalog([local], { category: 0, locality: 3, language: 2, verification: 1 }));
  assert.deepEqual(ranked.map(r => r.platform.id), ['a']);
});

test('equal scores use a stable identifier order', () => {
  const a = platform({ id: 'aaa' });
  const b = platform({ id: 'bbb' });
  assert.deepEqual(rankPlatforms(request, catalog([b, a])).map(r => r.platform.id), ['aaa', 'bbb']);
});


test('multiple actions match independently without duplicates or cross-action exclusions', () => {
  const mixed = platform({ id: 'mixed', capabilities: [
    { action: 'give', category: 'kids', destination: 'https://example.org/give' },
    { action: 'donate', category: 'kids', destination: 'https://example.org/donate' },
  ], restrictions: [{ action: 'give', category: 'kids', impact: 'exclude', subtypeNote: null, explanations: labels('No giving') }] });
  const donationOnly = platform({ id: 'donation', capabilities: [{ action: 'donate', category: 'kids', destination: null }] });
  const ranked = rankPlatforms({ ...request, actions: ['give', 'donate'] }, catalog([mixed, donationOnly]));
  assert.deepEqual(ranked.map(row => row.platform.id).sort(), ['donation', 'mixed']);
  assert.equal(ranked.find(row => row.platform.id === 'mixed')?.matchedCapability.action, 'donate');
});

test('rejects duplicate or wrong-journey actions', () => {
  assert.equal(parseDiscoveryRequest({ ...request, actions: ['give', 'give'] }, taxonomy).ok, false);
  assert.equal(parseDiscoveryRequest({ ...request, actions: ['give', 'receive'] }, taxonomy).ok, false);
});
