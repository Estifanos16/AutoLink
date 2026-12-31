import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { localizedText } from '../src/lib/record-label.ts';

const here = dirname(fileURLToPath(import.meta.url));
const knowledgeDir = join(here, '..', 'src', 'app', '(dashboard)', 'dashboard', 'knowledge');

const bilingual = {
  name: 'trial',
  slug: 'trial',
  translations: [
    { language: 'en', name: 'trial' },
    { language: 'am', name: 'የሙከራ ስርዓት' },
  ],
};

test('shows the Amharic name when dashboard language is am', () => {
  assert.equal(localizedText(bilingual.name, bilingual.translations, 'am', 'name'), 'የሙከራ ስርዓት');
});

test('shows the English name when dashboard language is en', () => {
  assert.equal(localizedText(bilingual.name, bilingual.translations, 'en', 'name'), 'trial');
});

test('falls back to English when the Amharic translation is missing', () => {
  const enOnly = { name: 'Engine', translations: [{ language: 'en', name: 'Engine' }] };
  assert.equal(localizedText(enOnly.name, enOnly.translations, 'am', 'name'), 'Engine');
});

test('falls back to English when the Amharic translation is blank', () => {
  const blank = { name: 'Brakes', translations: [{ language: 'am', name: '   ' }] };
  assert.equal(localizedText(blank.name, blank.translations, 'am', 'name'), 'Brakes');
});

test('falls back to the canonical value when there are no translations', () => {
  assert.equal(localizedText('Solo', [], 'am', 'name'), 'Solo');
  assert.equal(localizedText('Solo', undefined, 'am', 'name'), 'Solo');
});

test('resolves title fields for procedures, problems, media and guides', () => {
  const tr = [{ language: 'am', title: 'የጥገና መመሪያ' }];
  assert.equal(localizedText('Repair Guide', tr, 'am', 'title'), 'የጥገና መመሪያ');
  assert.equal(localizedText('Repair Guide', tr, 'en', 'title'), 'Repair Guide');
});

const panels: [string, RegExp][] = [
  ['SystemsPanel.tsx', /localizedText\(s\.name, s\.translations, lang, 'name'\)/],
  ['ComponentsPanel.tsx', /localizedText\(c\.name, c\.translations, lang, 'name'\)/],
  ['ProceduresPanel.tsx', /localizedText\(p\.title, p\.translations, lang, 'title'\)/],
  ['ProblemsPanel.tsx', /localizedText\(p\.title, p\.translations, lang, 'title'\)/],
  ['MediaPanel.tsx', /localizedText\(m\.title, m\.translations, lang, 'title'\)/],
];

for (const [file, pattern] of panels) {
  test(`${file} renders the localized name/title and reads lang from useI18n`, () => {
    const src = readFileSync(join(knowledgeDir, file), 'utf8');
    assert.match(src, pattern);
    assert.match(src, /const \{ t, lang \} = useI18n\(\)/);
    // Language switching must not require a hard refresh.
    assert.doesNotMatch(src, /location\.reload|window\.location/);
  });
}

test('guides page renders the localized title', () => {
  const src = readFileSync(join(knowledgeDir, '..', 'guides', 'page.tsx'), 'utf8');
  assert.match(src, /localizedText\(g\.title, g\.translations, lang, 'title'\)/);
  assert.match(src, /const \{ t, lang \} = useI18n\(\)/);
});

test('system name resolution is independent of the category label', () => {
  const src = readFileSync(join(knowledgeDir, 'SystemsPanel.tsx'), 'utf8');
  // The name cell uses the record's own translations; the category cell keeps
  // using categoryLabel. They must not be conflated.
  assert.match(src, /localizedText\(s\.name, s\.translations, lang, 'name'\)/);
  assert.match(src, /categoryLabel\(s/);
  assert.doesNotMatch(src, /categoryLabel\(s\.name|localizedText\(s\.category/);
});

test('slugs and ids are rendered unchanged', () => {
  const systems = readFileSync(join(knowledgeDir, 'SystemsPanel.tsx'), 'utf8');
  const guides = readFileSync(join(knowledgeDir, '..', 'guides', 'page.tsx'), 'utf8');
  assert.match(systems, /\{s\.slug\}/);
  assert.match(guides, /\{g\.slug\}/);
});
