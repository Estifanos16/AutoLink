import en from '../src/lib/i18n/en';
import am from '../src/lib/i18n/am';

type Dict = Record<string, unknown>;

function flatten(dict: Dict, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(dict)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      out[path] = value;
    } else if (typeof value === 'object' && value !== null) {
      Object.assign(out, flatten(value as Dict, path));
    }
  }
  return out;
}

const enFlat = flatten(en as unknown as Dict);
const amFlat = flatten(am as unknown as Dict);

describe('i18n dictionaries', () => {
  it('has identical key sets in English and Amharic', () => {
    expect(Object.keys(amFlat).sort()).toEqual(Object.keys(enFlat).sort());
  });

  it('has no empty translations', () => {
    const empty = Object.entries(amFlat)
      .filter(([, value]) => value.trim().length === 0)
      .map(([key]) => key);
    expect(empty).toEqual([]);
  });

  it('keeps interpolation placeholders in sync', () => {
    const params = (s: string) =>
      [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    const mismatched = Object.keys(enFlat).filter(
      (key) =>
        JSON.stringify(params(amFlat[key])) !==
        JSON.stringify(params(enFlat[key])),
    );
    expect(mismatched).toEqual([]);
  });
});
