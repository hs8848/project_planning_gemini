import {
  Allocation,
  CapacitySprint,
  FeatureEstimate,
  SKILLSET_TO_TASK,
  Skillset,
  SprintSummary,
} from '../types';

export function roundSp(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeRemainingFeatures(
  estimates: FeatureEstimate[],
  allocations: Allocation[],
): FeatureEstimate[] {
  const usedMap = new Map<string, { BA: number; Dev: number; QA: number }>();

  for (const alloc of allocations) {
    const entry = usedMap.get(alloc.featureId) ?? { BA: 0, Dev: 0, QA: 0 };
    if (alloc.skillset === 'BA') entry.BA += alloc.baSp;
    if (alloc.skillset === 'Dev') entry.Dev += alloc.devSp;
    if (alloc.skillset === 'QA') entry.QA += alloc.qaSp;
    usedMap.set(alloc.featureId, entry);
  }

  const remaining: FeatureEstimate[] = [];
  for (const est of estimates) {
    const used = usedMap.get(est.featureId) ?? { BA: 0, Dev: 0, QA: 0 };
    const baSp = Math.max(0, roundSp(est.baSp - used.BA));
    const devSp = Math.max(0, roundSp(est.devSp - used.Dev));
    const qaSp = Math.max(0, roundSp(est.qaSp - used.QA));
    const totalEffortEstimate = roundSp(baSp + devSp + qaSp);
    if (totalEffortEstimate > 0) {
      remaining.push({
        stream: est.stream,
        featureId: est.featureId,
        feature: est.feature,
        baSp,
        devSp,
        qaSp,
        totalEffortEstimate,
      });
    }
  }
  return remaining;
}

export function createAllocationForDrop(
  estimates: FeatureEstimate[],
  allocations: Allocation[],
  featureId: string,
  sprintCode: string,
  skillset: Skillset,
): Allocation | null {
  const remaining = computeRemainingFeatures(estimates, allocations);
  const feature = remaining.find((f) => f.featureId === featureId);
  if (!feature) return null;

  const sp = skillset === 'BA' ? feature.baSp : skillset === 'Dev' ? feature.devSp : feature.qaSp;
  if (sp <= 0) {
    // Silently blocked when remaining SP for the target skillset is 0
    return null;
  }

  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `alloc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  return {
    id,
    sprintCode,
    stream: feature.stream,
    featureId: feature.featureId,
    feature: feature.feature,
    skillset,
    task: SKILLSET_TO_TASK[skillset],
    baSp: skillset === 'BA' ? sp : 0,
    devSp: skillset === 'Dev' ? sp : 0,
    qaSp: skillset === 'QA' ? sp : 0,
  };
}

export function computeSprintSummary(
  sprint: CapacitySprint,
  allocations: Allocation[],
): SprintSummary {
  const sprintAllocs = allocations.filter((a) => a.sprintCode === sprint.sprintCode);
  const estimateBa = roundSp(sprintAllocs.reduce((sum, a) => sum + a.baSp, 0));
  const estimateDev = roundSp(sprintAllocs.reduce((sum, a) => sum + a.devSp, 0));
  const estimateQa = roundSp(sprintAllocs.reduce((sum, a) => sum + a.qaSp, 0));
  const estimateTotal = roundSp(estimateBa + estimateDev + estimateQa);

  const capacityBa = roundSp(sprint.baSp);
  const capacityDev = roundSp(sprint.devSp);
  const capacityQa = roundSp(sprint.qaSp);
  const capacityTotal = roundSp(capacityBa + capacityDev + capacityQa);

  return {
    sprintCode: sprint.sprintCode,
    estimateBa,
    estimateDev,
    estimateQa,
    estimateTotal,
    capacityBa,
    capacityDev,
    capacityQa,
    capacityTotal,
    surplusBa: roundSp(capacityBa - estimateBa),
    surplusDev: roundSp(capacityDev - estimateDev),
    surplusQa: roundSp(capacityQa - estimateQa),
    surplusTotal: roundSp(capacityTotal - estimateTotal),
  };
}

export function getStatusVariant(surplus: number): 'surplus' | 'balanced' | 'deficit' {
  const rounded = roundSp(surplus);
  if (rounded < 0) return 'deficit';
  if (rounded > 0) return 'surplus';
  return 'balanced';
}
