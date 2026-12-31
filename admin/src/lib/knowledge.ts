// Shared types for the automotive knowledge admin sections.

export interface VehicleRef {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

export interface Paged<T> {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface Generation {
  id: string;
  modelId: string;
  name: string;
  chassisCode: string | null;
  yearStart: number | null;
  yearEnd: number | null;
  description: string | null;
  isActive: boolean;
  model: VehicleRef;
  configurationCount: number;
}

export interface Configuration {
  id: string;
  modelId: string;
  generationId: string | null;
  name: string;
  engineType: string | null;
  fuelType: string | null;
  displacementCc: number | null;
  cylinders: number | null;
  horsepower: number | null;
  torqueNm: number | null;
  transmission: string | null;
  drivetrain: string | null;
  trim: string | null;
  yearStart: number | null;
  yearEnd: number | null;
  description: string | null;
  isActive: boolean;
  model: VehicleRef;
  generation: { id: string; name: string } | null;
}

/** Selectable category option: `value` is the canonical English filter key. */
export interface CategoryOption {
  value: string;
  label: string;
  /** Language the label was resolved from (may differ from the UI language). */
  language: string;
}

/** Admin management view of one category and its stored translations. */
export interface ManagedCategory {
  category: string;
  usageCount: number;
  inUse: boolean;
  managed: boolean;
  translations: { language: string; name: string }[];
}

export type CategoryScope = 'system' | 'guide';

export interface SystemEntry {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string | null;
  /** Canonical English category value (same as `category` on admin DTOs). */
  categoryKey?: string | null;
  isActive: boolean;
  componentCount: number;
  translations?: { language: string; name: string | null }[];
}

export interface SystemDetail extends SystemEntry {
  components: Component[];
}

export interface Component {
  id: string;
  systemId: string;
  name: string;
  description: string | null;
  purpose: string | null;
  location: string | null;
  isActive: boolean;
  system: { id: string; name: string };
  procedureCount: number;
  problemCount: number;
  translations?: {
    language: string;
    name: string | null;
    description?: string | null;
    purpose?: string | null;
    location?: string | null;
  }[];
}

export interface Procedure {
  id: string;
  title: string;
  summary: string | null;
  content: string;
  systemId: string | null;
  componentId: string | null;
  intervalKm: number | null;
  intervalMonths: number | null;
  safetyNotes: string | null;
  source: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  system: { id: string; name: string } | null;
  component: { id: string; name: string } | null;
  vehicles: VehicleRef[];
  translations?: {
    language: string;
    title: string | null;
    summary?: string | null;
    content?: string | null;
    safetyNotes?: string | null;
  }[];
}

export interface Problem {
  id: string;
  title: string;
  summary: string | null;
  symptoms: string | null;
  possibleCauses: string[];
  diagnosticSteps: string[];
  repairGuidance: string | null;
  safetyWarnings: string[];
  severity: string | null;
  systemId: string | null;
  componentId: string | null;
  source: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  system: { id: string; name: string } | null;
  component: { id: string; name: string } | null;
  vehicles: VehicleRef[];
  translations?: {
    language: string;
    title: string | null;
    summary?: string | null;
  }[];
}

export interface MediaAsset {
  id: string;
  type: 'IMAGE' | 'DIAGRAM' | 'VIDEO' | 'AUDIO' | 'DOCUMENT';
  url: string;
  title: string | null;
  description: string | null;
  altText: string | null;
  source: string | null;
  license: string | null;
  attribution: string | null;
  ownerType: string | null;
  ownerId: string | null;
  isActive: boolean;
  translations?: {
    language: string;
    title: string | null;
    description?: string | null;
    altText?: string | null;
  }[];
}

export interface DatasetSource {
  id: string;
  name: string;
  license: string | null;
  attribution: string | null;
  url: string | null;
  description: string | null;
  isActive: boolean;
}

export interface ImportBatch {
  id: string;
  entityType: string;
  status: 'VALIDATED' | 'IMPORTED' | 'FAILED';
  dryRun: boolean;
  sourceId: string | null;
  sourceName: string | null;
  license: string | null;
  attribution: string | null;
  fileName: string | null;
  totalRecords: number;
  imported: number;
  skipped: number;
  failed: number;
  errors: { row: number; field?: string; message: string }[] | null;
  createdAt: string;
  completedAt: string | null;
}

export const inputCls =
  'rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30';
export const btnCls =
  'rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50';
export const btnGhostCls =
  'rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100';
export const btnDangerCls =
  'rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50';
export const badgeCls = (active: boolean, kind: 'active' | 'published' = 'active') =>
  `rounded-full px-2 py-0.5 text-xs font-medium ${
    kind === 'published'
      ? active
        ? 'bg-green-100 text-green-700'
        : 'bg-amber-100 text-amber-700'
      : active
        ? 'bg-green-100 text-green-700'
        : 'bg-slate-200 text-slate-600'
  }`;
