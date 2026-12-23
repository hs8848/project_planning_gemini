import { describe, expect, it } from 'vitest';
import {
  formatDateDdMmmYy,
  formatSignedSp,
  formatSp,
  formatSprintCode,
} from '../src/utils/formatters';

describe('formatters', () => {
  it('formats sprint codes with S-xxx padding', () => {
    expect(formatSprintCode(1)).toBe('S-001');
    expect(formatSprintCode(12)).toBe('S-012');
    expect(formatSprintCode(123)).toBe('S-123');
    expect(formatSprintCode(0)).toBe('S-001');
  });

  it('formats dates as dd-mmm-yy', () => {
    expect(formatDateDdMmmYy('04-Jan-27')).toBe('04-Jan-27');
    expect(formatDateDdMmmYy(new Date(2027, 0, 4))).toBe('04-Jan-27');
    expect(formatDateDdMmmYy(new Date(2027, 11, 31))).toBe('31-Dec-27');
    expect(formatDateDdMmmYy('invalid-date')).toBe('invalid-date');
  });

  it('formats SP and signed SP values cleanly', () => {
    expect(formatSp(3)).toBe('3');
    expect(formatSp(3.5)).toBe('3.5');
    expect(formatSignedSp(2)).toBe('+2');
    expect(formatSignedSp(0)).toBe('0');
    expect(formatSignedSp(-1.5)).toBe('-1.5');
  });
});
