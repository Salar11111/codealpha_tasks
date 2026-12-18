import { describe, expect, test } from 'vitest';
import { initials, when } from './utils.js';

describe('feed display helpers', () => {
  test('initials use the first two name parts', () => {
    expect(initials('Mina Cho')).toBe('MC');
    expect(initials('  avery  ')).toBe('A');
  });

  test('very recent times read as just now', () => {
    expect(when(new Date())).toBe('just now');
    expect(when('not-a-date')).toBe('');
  });
});
