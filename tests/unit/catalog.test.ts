import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readCatalog } from '../../src/lib/discovery/catalog.ts';

test('catalog loading requests the catalog and taxonomy in parallel without duplication', async (context) => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-key';
  const calls: string[] = [];
  context.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const path = new URL(typeof input === 'string' ? input : input instanceof URL ? input : input.url).pathname;
    calls.push(path);
    const data = path.endsWith('read_shuk_catalog')
      ? { weights: { category: 4, locality: 3, language: 2, verification: 1 }, platforms: [] }
      : [];
    return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
  });

  let taxonomyReads = 0;
  await readCatalog(async () => {
    taxonomyReads += 1;
    return [];
  });

  assert.equal(taxonomyReads, 1);
  assert.equal(calls.filter(path => path.endsWith('read_shuk_catalog')).length, 1);
  assert.equal(calls.filter(path => path.endsWith('read_shuk_taxonomy')).length, 0);
});
