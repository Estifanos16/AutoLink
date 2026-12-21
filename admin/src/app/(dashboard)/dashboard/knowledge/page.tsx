'use client';

import { useState } from 'react';
import SystemsPanel from './SystemsPanel';
import ComponentsPanel from './ComponentsPanel';
import ProceduresPanel from './ProceduresPanel';
import ProblemsPanel from './ProblemsPanel';
import MediaPanel from './MediaPanel';

const TABS = [
  { id: 'systems', label: 'Systems' },
  { id: 'components', label: 'Components' },
  { id: 'procedures', label: 'Procedures' },
  { id: 'problems', label: 'Problems' },
  { id: 'media', label: 'Media' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function KnowledgePage() {
  const [tab, setTab] = useState<TabId>('systems');

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Knowledge Base</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === t.id ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 shadow-sm'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {tab === 'systems' && <SystemsPanel />}
        {tab === 'components' && <ComponentsPanel />}
        {tab === 'procedures' && <ProceduresPanel />}
        {tab === 'problems' && <ProblemsPanel />}
        {tab === 'media' && <MediaPanel />}
      </div>
    </div>
  );
}
