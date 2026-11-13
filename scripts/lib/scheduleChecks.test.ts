import { describe, expect, it } from 'vitest';
import { dateRange } from './dates.ts';
import { checkRunway, runwayDays } from './scheduleChecks.ts';

const files = dateRange('2026-11-01', 200).map((date) => ({ date }));

describe('checkRunway', () => {
  it('passes when enough days remain after today', () => {
    // Last file is 2027-05-19; 180 days after 2026-11-20 is 2027-05-19.
    expect(checkRunway(files, '2026-11-20', 180)).toEqual([]);
    expect(runwayDays(files, '2026-11-20')).toBe(180);
  });

  it('fails one day later, and explains how to extend', () => {
    const problems = checkRunway(files, '2026-11-21', 180);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/2027-05-19.*puzzles:build/);
  });

  it('fails with no files at all', () => {
    expect(checkRunway([], '2026-11-20', 1)).toHaveLength(1);
    expect(runwayDays([], '2026-11-20')).toBe(0);
  });
});
