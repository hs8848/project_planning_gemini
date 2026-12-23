import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { FeatureEstimate } from '../types';
import { formatSp } from '../utils/formatters';

interface TaskCardProps {
  feature: FeatureEstimate;
}

export const TaskCardBody: React.FC<{ feature: FeatureEstimate }> = ({ feature }) => (
  <>
    <div className="task-card-top">
      <span className="task-stream">{feature.stream}</span>
      <span className="task-id">ID: {feature.featureId}</span>
    </div>
    <p className="task-title">{feature.feature}</p>
    <div className="task-sp-pills">
      <span className={`sp-pill ${feature.baSp <= 0 ? 'zero' : ''}`}>
        BA: {formatSp(feature.baSp)}
      </span>
      <span className={`sp-pill ${feature.devSp <= 0 ? 'zero' : ''}`}>
        Dev: {formatSp(feature.devSp)}
      </span>
      <span className={`sp-pill ${feature.qaSp <= 0 ? 'zero' : ''}`}>
        QA: {formatSp(feature.qaSp)}
      </span>
    </div>
  </>
);

export const TaskCard: React.FC<TaskCardProps> = ({ feature }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `feature::${feature.featureId}`,
    data: {
      type: 'feature',
      feature,
    },
  });

  return (
    <div
      ref={setNodeRef}
      className={`task-card ${isDragging ? 'dragging' : ''}`}
      data-testid={`task-card-${feature.featureId}`}
      {...listeners}
      {...attributes}
    >
      <TaskCardBody feature={feature} />
    </div>
  );
};
