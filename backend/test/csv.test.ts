import { describe, it, expect } from 'vitest';
import { toCsv } from '../src/lib/csv.ts';

describe('CSV export', () => {
  it('escapes quotes, commas, newlines', () => {
    const csv = toCsv(
      ['a', 'b'],
      [
        ['x,y', 'he said "hi"'],
        ['line1\nline2', 'z'],
      ],
    );
    expect(csv).toContain('"x,y"');
    expect(csv).toContain('"he said ""hi"""');
    expect(csv).toContain('"line1\nline2"');
    expect(csv.endsWith('\r\n')).toBe(true);
  });
  it('neutralizes CSV/formula injection', () => {
    const csv = toCsv(['v'], [['=1+1'], ['+cmd'], ['-2'], ['@SUM'], ['\t=x'], ['=HYPERLINK("http://evil","x")']]);
    expect(csv).not.toMatch(/(^|,|\r|\n)\s*[=+@]/m);
    expect(csv).not.toMatch(/(^|,|\r|\n)\s*-(?=\d)/m);
    expect(csv).toContain("'="); // guard prefix inserted
  });
});
