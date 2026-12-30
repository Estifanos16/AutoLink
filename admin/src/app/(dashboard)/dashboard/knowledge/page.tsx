'use client';

import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import SystemsPanel from './SystemsPanel';
import ComponentsPanel from './ComponentsPanel';
import ProceduresPanel from './ProceduresPanel';
import ProblemsPanel from './ProblemsPanel';
import MediaPanel from './MediaPanel';
import CategoriesPanel from './CategoriesPanel';

const TABS = [
  { id: 'systems', labelKey: 'knowledge.tabs.systems' },
  { id: 'components', labelKey: 'knowledge.tabs.components' },
  { id: 'procedures', labelKey: 'knowledge.tabs.procedures' },
  { id: 'problems', labelKey: 'knowledge.tabs.problems' },
  { id: 'media', labelKey: 'knowledge.tabs.media' },
  { id: 'categories', labelKey: 'knowledge.tabs.categories' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function KnowledgePage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<TabId>('systems');

  return (
    <div>
      <p className="text-sm text-slate-500">{t('knowledge.subtitle')}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {TABS.map((tabDef) => (
          <button
            key={tabDef.id}
            onClick={() => setTab(tabDef.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === tabDef.id ? 'bg-brand-500 text-ink' : 'bg-surface text-slate-700 shadow-sm'
            }`}
          >
            {t(tabDef.labelKey)}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {tab === 'systems' && <SystemsPanel />}
        {tab === 'components' && <ComponentsPanel />}
        {tab === 'procedures' && <ProceduresPanel />}
        {tab === 'problems' && <ProblemsPanel />}
        {tab === 'media' && <MediaPanel />}
        {tab === 'categories' && <CategoriesPanel />}
      </div>
    </div>
  );
}
