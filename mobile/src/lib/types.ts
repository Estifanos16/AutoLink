export type UserRole = 'DRIVER' | 'ADMIN';

export interface VehicleSummary {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

export interface User {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  vehicle: VehicleSummary | null;
  preferredLanguage?: 'en' | 'am';
  createdAt: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface StoredSession {
  token: string;
  user: User;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface VehicleBrand {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleModel {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  brandId: string;
  brand: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

export interface BrandDetail extends VehicleBrand {
  models: VehicleModel[];
}

export interface VehicleRef {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

export interface VehicleGeneration {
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
  createdAt: string;
  updatedAt: string;
}

export interface VehicleConfiguration {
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
  createdAt: string;
  updatedAt: string;
}

export interface LocalizedMeta {
  /** Language the API actually served (falls back to 'en'). */
  language?: 'en' | 'am';
  /** Languages with stored translations for this item. */
  availableLanguages?: ('en' | 'am')[];
}

/** Selectable category option: `value` is the canonical English filter key. */
export interface CategoryOption {
  value: string;
  label: string;
  /** Language the label was resolved from (may differ from the UI language). */
  language?: 'en' | 'am';
}

export interface VehicleSystem extends LocalizedMeta {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  /** Category display label in the resolved language. */
  category: string | null;
  /** Canonical English category value used for filtering. */
  categoryKey?: string | null;
  isActive: boolean;
  componentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SystemComponent extends LocalizedMeta {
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
  createdAt: string;
  updatedAt: string;
}

export interface SystemDetail extends VehicleSystem {
  components: SystemComponent[];
}

export interface MaintenanceProcedure extends LocalizedMeta {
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
  createdAt: string;
  updatedAt: string;
}

export interface VehicleProblem extends LocalizedMeta {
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
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset extends LocalizedMeta {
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
  createdAt: string;
  updatedAt: string;
}

export interface GuideVehicleLink extends LocalizedMeta {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  /** Category display label in the resolved language. */
  category: string;
  /** Canonical English category value. */
  categoryKey?: string;
  publishedAt: string | null;
}

export interface ModelOverviewModel {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  brand: { id: string; name: string };
}

export interface ModelOverview {
  model: ModelOverviewModel;
  generations: VehicleGeneration[];
  configurations: VehicleConfiguration[];
  systems: VehicleSystem[];
  procedures: MaintenanceProcedure[];
  problems: VehicleProblem[];
  guides: GuideVehicleLink[];
  media: MediaAsset[];
}

export interface Guide extends LocalizedMeta {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  /** Category display label in the resolved language. */
  category: string;
  /** Canonical English category value. */
  categoryKey?: string;
  isPublished: boolean;
  publishedAt: string | null;
  authorId: string | null;
  vehicles?: VehicleRef[];
  createdAt: string;
  updatedAt: string;
}

export type AssistanceStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'CANCELLED';

export interface AssistanceRequest {
  id: string;
  description: string;
  status: AssistanceStatus;
  driverId: string;
  createdAt: string;
  updatedAt: string;
}
