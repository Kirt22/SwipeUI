import { describe, expect, it } from 'vitest';
import { addStamp, formatStamp, parseStamp } from './stamp.ts';

describe('stamp', () => {
  it('formats and parses the first line', () => {
    const content = `${formatStamp({ name: 'cn', version: '1.2.0' })}\nexport const a = 1;\n`;
    expect(parseStamp(content)).toEqual({ name: 'cn', version: '1.2.0' });
  });

  it('returns undefined without a stamp, or when it is not on the first line', () => {
    expect(parseStamp('export const a = 1;\n')).toBeUndefined();
    expect(parseStamp('\n// swipeui:cn@1.0.0\n')).toBeUndefined();
    expect(parseStamp('// swipeui:cn@latest\n')).toBeUndefined();
  });

  it('accepts CRLF line endings', () => {
    expect(parseStamp('// swipeui:tab-bar-basic@2.0.1\r\nexport {};\r\n')).toEqual({
      name: 'tab-bar-basic',
      version: '2.0.1',
    });
  });

  it('adds a stamp, and replaces an existing one instead of stacking', () => {
    const once = addStamp("import x from 'x';\n", { name: 'button', version: '1.0.0' });
    expect(once).toBe("// swipeui:button@1.0.0\nimport x from 'x';\n");
    const twice = addStamp(once, { name: 'button', version: '1.1.0' });
    expect(twice).toBe("// swipeui:button@1.1.0\nimport x from 'x';\n");
  });
});
