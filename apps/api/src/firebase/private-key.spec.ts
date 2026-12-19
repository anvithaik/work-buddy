import { createPrivateKey, generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { normalizePrivateKey } from './private-key.js';

// A real throwaway key, so we can check Node can actually parse the result.
const pem = generateKeyPairSync('rsa', { modulusLength: 1024 })
  .privateKey.export({ type: 'pkcs8', format: 'pem' })
  .toString();
const escaped = pem.replace(/\n/g, '\\n');

const parses = (key: string) => createPrivateKey(normalizePrivateKey(key)).type === 'private';

describe('normalizePrivateKey', () => {
  it('accepts the key with real line breaks', () => {
    expect(parses(pem)).toBe(true);
  });

  it('accepts the key with "\\n" written as text (the .env style)', () => {
    expect(parses(escaped)).toBe(true);
  });

  it('accepts the key wrapped in quotes', () => {
    expect(parses(`"${escaped}"`)).toBe(true);
  });

  it('accepts a trailing comma and spaces copied from the JSON file', () => {
    expect(parses(`  "${escaped}",  `)).toBe(true);
  });

  it('accepts line breaks that became spaces', () => {
    expect(parses(pem.replace(/\n/g, ' '))).toBe(true);
  });

  it('returns the text unchanged when there are no markers', () => {
    expect(normalizePrivateKey('abc')).toBe('abc');
  });
});
