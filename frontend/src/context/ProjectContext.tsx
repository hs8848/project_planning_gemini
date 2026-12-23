import React, { createContext, useCallback, useContext, useState } from 'react';
import { apiClient } from '../api/client';
import {
  CapacitySprint,
  FeatureEstimate,
  ProjectData,
  ProjectSummary,
  Skillset,
} from '../types';
import { createAllocationForDrop } from '../utils/calculations';

interface ProjectContextValue {
  savedProjects: ProjectSummary[];
  openProjects: Record<string, ProjectData>;
  dirtyIds: Set<string>;
  activeProjectId: string | null;
  activeProject: ProjectData | null;
  refreshProjects: (token: string) => Promise<void>;
  createProject: (token: string, name: string) => Promise<ProjectData>;
  openProject: (token: string, projectId: string, version?: string) => Promise<ProjectData>;
  switchProject: (projectId: string | null) => void;
  saveActiveProject: (token: string) => Promise<ProjectData | null>;
  saveAllDirtyProjects: (token: string) => Promise<void>;
  importProjectFile: (token: string, file: File) => Promise<ProjectData>;
  setCapacity: (sprints: CapacitySprint[]) => void;
  setEstimates: (estimates: FeatureEstimate[], clearAllocations?: boolean) => void;
  allocateFeature: (featureId: string, sprintCode: string, skillset: Skillset) => boolean;
  removeAllocation: (allocationId: string) => void;
  resetAll: () => void;
}

const ProjectContext = createContext<ProjectContextValue | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [savedProjects, setSavedProjects] = useState<ProjectSummary[]>([]);
  const [openProjects, setOpenProjects] = useState<Record<string, ProjectData>>({});
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set());
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  const activeProject = activeProjectId ? openProjects[activeProjectId] ?? null : null;

  const markDirty = useCallback((projectId: string) => {
    setDirtyIds((prev) => {
      const next = new Set(prev);
      next.add(projectId);
      return next;
    });
  }, []);

  const clearDirty = useCallback((projectId: string) => {
    setDirtyIds((prev) => {
      const next = new Set(prev);
      next.delete(projectId);
      return next;
    });
  }, []);

  const refreshProjects = useCallback(async (token: string) => {
    const list = await apiClient.listProjects(token);
    setSavedProjects(list);
  }, []);

  const createProject = useCallback(
    async (token: string, name: string) => {
      const created = await apiClient.createProject(token, name);
      setOpenProjects((prev) => ({ ...prev, [created.id]: created }));
      setActiveProjectId(created.id);
      await refreshProjects(token);
      return created;
    },
    [refreshProjects],
  );

  const openProject = useCallback(
    async (token: string, projectId: string, version?: string) => {
      const loaded = version
        ? await apiClient.getProjectVersion(token, projectId, version)
        : await apiClient.getProject(token, projectId);
      setOpenProjects((prev) => ({ ...prev, [loaded.id]: loaded }));
      clearDirty(loaded.id);
      setActiveProjectId(loaded.id);
      return loaded;
    },
    [clearDirty],
  );

  const switchProject = useCallback((projectId: string | null) => {
    setActiveProjectId(projectId);
  }, []);

  const saveActiveProject = useCallback(
    async (token: string) => {
      if (!activeProject) return null;
      const saved = await apiClient.saveProject(token, activeProject);
      setOpenProjects((prev) => ({ ...prev, [saved.id]: saved }));
      clearDirty(saved.id);
      await refreshProjects(token);
      return saved;
    },
    [activeProject, clearDirty, refreshProjects],
  );

  const saveAllDirtyProjects = useCallback(
    async (token: string) => {
      const ids = Array.from(dirtyIds);
      for (const id of ids) {
        const proj = openProjects[id];
        if (proj) {
          await apiClient.saveProject(token, proj);
        }
      }
      setDirtyIds(new Set());
    },
    [dirtyIds, openProjects],
  );

  const importProjectFile = useCallback(
    async (token: string, file: File) => {
      const imported = await apiClient.importProjectJson(token, file);
      setOpenProjects((prev) => ({ ...prev, [imported.id]: imported }));
      clearDirty(imported.id);
      setActiveProjectId(imported.id);
      await refreshProjects(token);
      return imported;
    },
    [clearDirty, refreshProjects],
  );

  const setCapacity = useCallback(
    (sprints: CapacitySprint[]) => {
      if (!activeProjectId) return;
      setOpenProjects((prev) => {
        const current = prev[activeProjectId];
        if (!current) return prev;
        return {
          ...prev,
          [activeProjectId]: {
            ...current,
            capacity: sprints,
          },
        };
      });
      clearDirty(activeProjectId);
    },
    [activeProjectId, clearDirty],
  );

  const setEstimates = useCallback(
    (estimates: FeatureEstimate[], clearAllocations = false) => {
      if (!activeProjectId) return;
      setOpenProjects((prev) => {
        const current = prev[activeProjectId];
        if (!current) return prev;
        return {
          ...prev,
          [activeProjectId]: {
            ...current,
            estimates,
            allocations: clearAllocations ? [] : current.allocations,
          },
        };
      });
      if (clearAllocations) {
        markDirty(activeProjectId);
      } else {
        clearDirty(activeProjectId);
      }
    },
    [activeProjectId, clearDirty, markDirty],
  );

  const allocateFeature = useCallback(
    (featureId: string, sprintCode: string, skillset: Skillset): boolean => {
      if (!activeProjectId) return false;
      let added = false;
      setOpenProjects((prev) => {
        const current = prev[activeProjectId];
        if (!current) return prev;
        const alloc = createAllocationForDrop(
          current.estimates,
          current.allocations,
          featureId,
          sprintCode,
          skillset,
        );
        if (!alloc) return prev;
        added = true;
        return {
          ...prev,
          [activeProjectId]: {
            ...current,
            allocations: [...current.allocations, alloc],
          },
        };
      });
      if (added) {
        markDirty(activeProjectId);
      }
      return added;
    },
    [activeProjectId, markDirty],
  );

  const removeAllocation = useCallback(
    (allocationId: string) => {
      if (!activeProjectId) return;
      setOpenProjects((prev) => {
        const current = prev[activeProjectId];
        if (!current) return prev;
        return {
          ...prev,
          [activeProjectId]: {
            ...current,
            allocations: current.allocations.filter((a) => a.id !== allocationId),
          },
        };
      });
      markDirty(activeProjectId);
    },
    [activeProjectId, markDirty],
  );

  const resetAll = useCallback(() => {
    setSavedProjects([]);
    setOpenProjects({});
    setDirtyIds(new Set());
    setActiveProjectId(null);
  }, []);

  return (
    <ProjectContext.Provider
      value={{
        savedProjects,
        openProjects,
        dirtyIds,
        activeProjectId,
        activeProject,
        refreshProjects,
        createProject,
        openProject,
        switchProject,
        saveActiveProject,
        saveAllDirtyProjects,
        importProjectFile,
        setCapacity,
        setEstimates,
        allocateFeature,
        removeAllocation,
        resetAll,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
};

export function useProject(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProject must be used inside ProjectProvider');
  return ctx;
}
