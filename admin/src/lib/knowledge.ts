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

export interface SystemEntry {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string | null;
  isActive: boolean;
  componentCount: number;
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
  'rounded-lg border border-slate-300 px-3 py-2 text-sm';
export const btnCls =
  'rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700';
export const btnGhostCls =
  'rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50';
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
