import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Allocation, CapacitySprint, Skillset } from '../types';
import { computeSprintSummary, getStatusVariant } from '../utils/calculations';
import { formatSignedSp, formatSp } from '../utils/formatters';

interface DropZoneProps {
  sprintCode: string;
  skillset: Skillset;
  isDraggingFeature: boolean;
}

const SKILLSET_LABELS: Record<Skillset, string> = {
  BA: 'Drop BA (Analysis)',
  Dev: 'Drop Dev (Build)',
  QA: 'Drop QA (Testing)',
};

const SkillsetDropZone: React.FC<DropZoneProps> = ({
  sprintCode,
  skillset,
  isDraggingFeature,
}) => {
  const { setNodeRef, isOver } = useDroppable({
    id: `drop::${sprintCode}::${skillset}`,
    data: {
      sprintCode,
      skillset,
    },
  });

  return (
    <div
      ref={setNodeRef}
      data-testid={`drop-${sprintCode}-${skillset}`}
      className={`drop-zone ${isDraggingFeature ? 'active-drag' : ''} ${isOver ? 'is-over' : ''}`}
    >
      {SKILLSET_LABELS[skillset]}
    </div>
  );
};

interface SprintCardProps {
  sprint: CapacitySprint;
  allocations: Allocation[];
  isDraggingFeature: boolean;
  onRemoveAllocation: (allocationId: string) => void;
}

export const SprintCard: React.FC<SprintCardProps> = ({
  sprint,
  allocations,
  isDraggingFeature,
  onRemoveAllocation,
}) => {
  const sprintAllocs = allocations.filter((a) => a.sprintCode === sprint.sprintCode);
  const summary = computeSprintSummary(sprint, allocations);

  const renderStatus = (val: number) => {
    const variant = getStatusVariant(val);
    return <span className={`status-badge ${variant}`}>{formatSignedSp(val)}</span>;
  };

  return (
    <section className="sprint-card" data-testid={`sprint-${sprint.sprintCode}`}>
      <div className="sprint-card-header">
        <div className="sprint-card-title">
          <span className="sprint-code-badge">{sprint.sprintCode}</span>
          <span className="sprint-dates">
            {sprint.startDate} &ndash; {sprint.endDate}
          </span>
        </div>
        <div className="sprint-dates">
          Capacity: {formatSp(summary.capacityTotal)} SP
        </div>
      </div>

      <div className="drop-zones-row">
        <SkillsetDropZone
          sprintCode={sprint.sprintCode}
          skillset="BA"
          isDraggingFeature={isDraggingFeature}
        />
        <SkillsetDropZone
          sprintCode={sprint.sprintCode}
          skillset="Dev"
          isDraggingFeature={isDraggingFeature}
        />
        <SkillsetDropZone
          sprintCode={sprint.sprintCode}
          skillset="QA"
          isDraggingFeature={isDraggingFeature}
        />
      </div>

      <table className="sprint-table">
        <thead>
          <tr>
            <th>Stream</th>
            <th>Start</th>
            <th>End</th>
            <th>Feature ID</th>
            <th>Feature</th>
            <th>Task</th>
            <th className="num-col">BA SP</th>
            <th className="num-col">Dev SP</th>
            <th className="num-col">QA SP</th>
            <th aria-label="Remove" />
          </tr>
        </thead>
        <tbody>
          {sprintAllocs.length === 0 ? (
            <tr>
              <td colSpan={10} className="sprint-empty-row">
                Drag a Feature from Tasks into BA, Dev, or QA above
              </td>
            </tr>
          ) : (
            sprintAllocs.map((alloc) => (
              <tr key={alloc.id} data-testid={`alloc-row-${alloc.id}`}>
                <td>{alloc.stream}</td>
                <td>{sprint.startDate}</td>
                <td>{sprint.endDate}</td>
                <td>{alloc.featureId}</td>
                <td>{alloc.feature}</td>
                <td>{alloc.task}</td>
                <td className="num-col">{formatSp(alloc.baSp)}</td>
                <td className="num-col">{formatSp(alloc.devSp)}</td>
                <td className="num-col">{formatSp(alloc.qaSp)}</td>
                <td style={{ textAlign: 'center', width: 28 }}>
                  <button
                    type="button"
                    className="remove-x"
                    aria-label={`Remove ${alloc.task} for ${alloc.featureId}`}
                    onClick={() => onRemoveAllocation(alloc.id)}
                  >
                    &times;
                  </button>
                </td>
              </tr>
            ))
          )}

          <tr className="summary-row estimate-row">
            <td colSpan={6}>Effort Estimate Total</td>
            <td className="num-col">{formatSp(summary.estimateBa)}</td>
            <td className="num-col">{formatSp(summary.estimateDev)}</td>
            <td className="num-col">{formatSp(summary.estimateQa)}</td>
            <td className="num-col">{formatSp(summary.estimateTotal)}</td>
          </tr>
          <tr className="summary-row">
            <td colSpan={6}>Capacity Total</td>
            <td className="num-col">{formatSp(summary.capacityBa)}</td>
            <td className="num-col">{formatSp(summary.capacityDev)}</td>
            <td className="num-col">{formatSp(summary.capacityQa)}</td>
            <td className="num-col">{formatSp(summary.capacityTotal)}</td>
          </tr>
          <tr className="summary-row">
            <td colSpan={6}>Surplus / Deficit (Capacity &minus; Estimate)</td>
            <td className="status-cell">{renderStatus(summary.surplusBa)}</td>
            <td className="status-cell">{renderStatus(summary.surplusDev)}</td>
            <td className="status-cell">{renderStatus(summary.surplusQa)}</td>
            <td className="status-cell">{renderStatus(summary.surplusTotal)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
};
