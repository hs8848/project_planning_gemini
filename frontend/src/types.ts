export type Skillset = 'BA' | 'Dev' | 'QA';
export type TaskType = 'Analysis' | 'Build' | 'Testing';
export type TabKey = 'plan' | 'capacity' | 'estimates';
export type ThemeMode = 'light' | 'dark';

export const SKILLSET_TO_TASK: Record<Skillset, TaskType> = {
  BA: 'Analysis',
  Dev: 'Build',
  QA: 'Testing',
};

export interface CapacitySprint {
  sprintNumber: number;
  sprintCode: string;
  startDate: string;
  endDate: string;
  baSp: number;
  devSp: number;
  qaSp: number;
  totalSp: number;
  extended: boolean;
}

export interface FeatureEstimate {
  stream: string;
  featureId: string;
  feature: string;
  baSp: number;
  devSp: number;
  qaSp: number;
  totalEffortEstimate: number;
}

export interface Allocation {
  id: string;
  sprintCode: string;
  stream: string;
  featureId: string;
  feature: string;
  skillset: Skillset;
  task: TaskType;
  baSp: number;
  devSp: number;
  qaSp: number;
}

export interface ProjectData {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  version?: string | null;
  capacity: CapacitySprint[];
  estimates: FeatureEstimate[];
  allocations: Allocation[];
}

export interface ProjectVersionSummary {
  version: string;
  savedAt: string;
  fileName: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  latestVersion: string;
  versionCount: number;
  versions: ProjectVersionSummary[];
}

export interface SprintSummary {
  sprintCode: string;
  estimateBa: number;
  estimateDev: number;
  estimateQa: number;
  estimateTotal: number;
  capacityBa: number;
  capacityDev: number;
  capacityQa: number;
  capacityTotal: number;
  surplusBa: number;
  surplusDev: number;
  surplusQa: number;
  surplusTotal: number;
}

export interface CapacityUploadResponse {
  sprints: CapacitySprint[];
  extendedCount: number;
  skippedRows: number;
}

export interface EstimatesUploadResponse {
  estimates: FeatureEstimate[];
  headerRow: number;
  skippedRows: number;
}
