'use client';

import { useI18n } from '@/lib/i18n';

export type ContentLang = 'en' | 'am';

/**
 * English / አማርኛ tab switcher for bilingual content entry forms.
 * Independent of the interface language — admins can enter either
 * language version regardless of the dashboard locale.
 */
export function LangTabs({
  value,
  onChange,
}: {
  value: ContentLang;
  onChange: (lang: ContentLang) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="inline-flex rounded-lg border border-slate-300 bg-surface p-0.5 text-xs font-semibold">
      {(['en', 'am'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onChange(l)}
          className={`rounded-md px-3 py-1.5 transition-colors ${
            value === l
              ? 'bg-brand-500 text-ink'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {l === 'en' ? t('knowledge.langTabs.english') : t('knowledge.langTabs.amharic')}
        </button>
      ))}
    </div>
  );
}
