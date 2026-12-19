import { describe, expect, it } from 'vitest';
import { parseCorsOrigins } from './cors-origins.js';

describe('parseCorsOrigins', () => {
  it('keeps a clean address as it is', () => {
    expect(parseCorsOrigins('https://site.vercel.app')).toEqual(['https://site.vercel.app']);
  });

  it('removes a trailing slash, quotes and spaces', () => {
    expect(parseCorsOrigins(' "https://site.vercel.app/" ')).toEqual(['https://site.vercel.app']);
  });

  it('splits several addresses by commas, spaces or new lines', () => {
    expect(parseCorsOrigins('https://a.app, https://b.app/\nhttp://localhost:3000')).toEqual([
      'https://a.app',
      'https://b.app',
      'http://localhost:3000',
    ]);
  });

  it('ignores empty parts', () => {
    expect(parseCorsOrigins('https://a.app,,')).toEqual(['https://a.app']);
  });
});
