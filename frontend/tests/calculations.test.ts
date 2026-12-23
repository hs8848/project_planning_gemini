import { describe, expect, it } from 'vitest';
import { Allocation, CapacitySprint, FeatureEstimate } from '../src/types';
import {
  computeRemainingFeatures,
  computeSprintSummary,
  createAllocationForDrop,
  getStatusVariant,
} from '../src/utils/calculations';

const sampleSprint: CapacitySprint = {
  sprintNumber: 1,
  sprintCode: 'S-001',
  startDate: '04-Jan-27',
  endDate: '15-Jan-27',
  baSp: 3,
  devSp: 5,
  qaSp: 3,
  totalSp: 11,
  extended: false,
};

const sampleEstimates: FeatureEstimate[] = [
  {
    stream: 'Equities',
    featureId: '10001',
    feature: 'Buy and Sell equity products',
    baSp: 2,
    devSp: 6,
    qaSp: 3,
    totalEffortEstimate: 11,
  },
];

describe('calculations', () => {
  it('allocates BA, Dev, QA and hides feature when remaining reaches 0', () => {
    const allocations: Allocation[] = [];

    const ba = createAllocationForDrop(sampleEstimates, allocations, '10001', 'S-001', 'BA');
    expect(ba).not.toBeNull();
    expect(ba?.task).toBe('Analysis');
    expect(ba?.baSp).toBe(2);
    allocations.push(ba!);

    // Silently blocked when BA remaining SP is 0
    const duplicateBa = createAllocationForDrop(
      sampleEstimates,
      allocations,
      '10001',
      'S-001',
      'BA',
    );
    expect(duplicateBa).toBeNull();

    // Unknown feature returns null
    expect(
      createAllocationForDrop(sampleEstimates, allocations, '99999', 'S-001', 'Dev'),
    ).toBeNull();

    const remAfterBa = computeRemainingFeatures(sampleEstimates, allocations);
    expect(remAfterBa).toHaveLength(1);
    expect(remAfterBa[0].baSp).toBe(0);
    expect(remAfterBa[0].devSp).toBe(6);

    const dev = createAllocationForDrop(sampleEstimates, allocations, '10001', 'S-001', 'Dev');
    const qa = createAllocationForDrop(sampleEstimates, allocations, '10001', 'S-001', 'QA');
    allocations.push(dev!, qa!);

    expect(computeRemainingFeatures(sampleEstimates, allocations)).toHaveLength(0);
  });

  it('computes sprint summary and status variants (surplus/balanced/deficit)', () => {
    const allocations: Allocation[] = [
      createAllocationForDrop(sampleEstimates, [], '10001', 'S-001', 'BA')!,
      createAllocationForDrop(sampleEstimates, [], '10001', 'S-001', 'Dev')!,
      createAllocationForDrop(sampleEstimates, [], '10001', 'S-001', 'QA')!,
    ];

    const summary = computeSprintSummary(sampleSprint, allocations);
    expect(summary.estimateBa).toBe(2);
    expect(summary.estimateDev).toBe(6);
    expect(summary.estimateQa).toBe(3);
    expect(summary.surplusBa).toBe(1);
    expect(summary.surplusDev).toBe(-1);
    expect(summary.surplusQa).toBe(0);
    expect(summary.surplusTotal).toBe(0);

    expect(getStatusVariant(1)).toBe('surplus');
    expect(getStatusVariant(-1)).toBe('deficit');
    expect(getStatusVariant(0)).toBe('balanced');
  });
});
