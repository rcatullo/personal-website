import { describe, expect, it } from 'vitest';
import {
  checkKatexTrust,
  generateMacros,
  getKatexOptions,
} from 'external/external_katex';

describe('checkKatexTrust', () => {
  it('should trust only htmlClass with exactly the text-transparent class', () => {
    expect(
      checkKatexTrust({ command: '\\htmlClass', class: 'text-transparent' })
    ).toBe(true);
    expect(
      checkKatexTrust({ command: '\\htmlClass', class: 'text-transparent evil' })
    ).toBe(false);
    expect(checkKatexTrust({ command: '\\htmlClass', class: 'evil' })).toBe(false);
    expect(checkKatexTrust({ command: '\\htmlClass' })).toBe(false);
    expect(
      checkKatexTrust({ command: '\\htmlStyle', class: 'text-transparent' })
    ).toBe(false);
    expect(checkKatexTrust({ command: '\\href' })).toBe(false);
    expect(checkKatexTrust({ command: '\\includegraphics' })).toBe(false);
  });
});

describe('generateMacros', () => {
  it('should return a fresh copy so callers cannot poison later renders', async () => {
    const first = await generateMacros();
    first['\\gradient'] = '\\htmlClass{evil}{#1}';
    first['\\injected'] = 'x';
    const second = await generateMacros();
    expect(second['\\gradient']).toBe('\\htmlClass{text-transparent}{#1}');
    expect(second['\\injected']).toBeUndefined();
    expect(second).not.toBe(first);
  });
});

describe('getKatexOptions', () => {
  it('should cap expansion and size and clone macros per render', async () => {
    const options = await getKatexOptions();
    expect(options.maxExpand).toBe(1000);
    expect(options.maxSize).toBe(10);
    const macros = options.macros as Record<string, string>;
    macros['\\gradient'] = 'poisoned';
    const nextOptions = await getKatexOptions();
    expect(
      (nextOptions.macros as Record<string, string>)['\\gradient']
    ).toBe('\\htmlClass{text-transparent}{#1}');
  });
});
