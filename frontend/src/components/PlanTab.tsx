import React, { useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useProject } from '../context/ProjectContext';
import { FeatureEstimate, Skillset } from '../types';
import { computeRemainingFeatures } from '../utils/calculations';
import { SprintCard } from './SprintCard';
import { TaskCard, TaskCardBody } from './TaskCard';

export const PlanTab: React.FC = () => {
  const { activeProject, allocateFeature, removeAllocation } = useProject();
  const [activeFeature, setActiveFeature] = useState<FeatureEstimate | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
  );

  const remainingFeatures = useMemo(() => {
    if (!activeProject) return [];
    return computeRemainingFeatures(activeProject.estimates, activeProject.allocations);
  }, [activeProject]);

  if (!activeProject) return null;

  const handleDragStart = (event: DragStartEvent) => {
    const feature = event.active.data.current?.feature as FeatureEstimate | undefined;
    setActiveFeature(feature ?? null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveFeature(null);
    const { active, over } = event;
    if (!over) return;

    const feature = active.data.current?.feature as FeatureEstimate | undefined;
    const dropData = over.data.current as { sprintCode?: string; skillset?: Skillset } | undefined;
    if (!feature || !dropData?.sprintCode || !dropData?.skillset) return;

    // Silently blocked if remaining SP for that skillset is 0
    allocateFeature(feature.featureId, dropData.sprintCode, dropData.skillset);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      autoScroll={{ enabled: true, threshold: { x: 0.15, y: 0.2 } }}
    >
      <div className="plan-workspace">
        <div className="plan-scroll-pane" aria-label="Sprint Plan Section">
          <div className="pane-header">
            <h2>Plan</h2>
            <span className="pane-count">{activeProject.capacity.length} sprints</span>
          </div>

          {activeProject.capacity.length === 0 ? (
            <div className="empty-state">
              <h3>No sprints loaded</h3>
              <p>Go to the Capacity tab and upload a Capacity CSV file to build your sprint plan.</p>
            </div>
          ) : (
            activeProject.capacity.map((sprint) => (
              <SprintCard
                key={sprint.sprintCode}
                sprint={sprint}
                allocations={activeProject.allocations}
                isDraggingFeature={Boolean(activeFeature)}
                onRemoveAllocation={removeAllocation}
              />
            ))
          )}
        </div>

        <aside className="tasks-scroll-pane" aria-label="Tasks Section">
          <div className="pane-header">
            <h2>Tasks</h2>
            <span className="pane-count">{remainingFeatures.length} remaining</span>
          </div>

          {remainingFeatures.length === 0 ? (
            <div className="empty-state">
              <h3>
                {activeProject.estimates.length === 0
                  ? 'No tasks uploaded'
                  : 'All features allocated'}
              </h3>
              <p>
                {activeProject.estimates.length === 0
                  ? 'Upload a Feature Estimates CSV in the Estimates tab to see draggable task cards here.'
                  : 'Every feature estimate has been fully allocated across your sprints.'}
              </p>
            </div>
          ) : (
            remainingFeatures.map((feat) => <TaskCard key={feat.featureId} feature={feat} />)
          )}
        </aside>
      </div>

      <DragOverlay>
        {activeFeature ? (
          <div className="task-card-overlay">
            <TaskCardBody feature={activeFeature} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};
