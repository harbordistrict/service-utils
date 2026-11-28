import { afterEach, describe, expect, it } from 'vitest';
import { optional, required } from '../src/config.js';

const KEY = 'SERVICE_UTILS_TEST_VAR';

afterEach(() => {
  delete process.env[KEY];
});

describe('required', () => {
  it('returns the value when set', () => {
    process.env[KEY] = 'value';
    expect(required(KEY)).toBe('value');
  });

  it('throws when missing', () => {
    expect(() => required(KEY)).toThrow(`Missing required env var: ${KEY}`);
  });

  it('throws when empty', () => {
    process.env[KEY] = '';
    expect(() => required(KEY)).toThrow();
  });
});

describe('optional', () => {
  it('returns the value when set', () => {
    process.env[KEY] = 'value';
    expect(optional(KEY, 'fallback')).toBe('value');
  });

  it('returns the fallback when missing', () => {
    expect(optional(KEY, 'fallback')).toBe('fallback');
  });

  it('keeps an explicitly empty value', () => {
    process.env[KEY] = '';
    expect(optional(KEY, 'fallback')).toBe('');
  });
});
