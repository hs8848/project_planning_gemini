import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useProject } from '../context/ProjectContext';
import { useTheme } from '../context/ThemeContext';

interface HeaderProps {
  onStatusMessage?: (msg: string | null) => void;
}

export const Header: React.FC<HeaderProps> = ({ onStatusMessage }) => {
  const { token, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    activeProject,
    activeProjectId,
    openProjects,
    dirtyIds,
    switchProject,
    saveAllDirtyProjects,
    resetAll,
  } = useProject();

  const openList = Object.values(openProjects);
  const isDirty = activeProjectId ? dirtyIds.has(activeProjectId) : false;

  const handleLogout = async () => {
    await logout(async () => {
      if (token && dirtyIds.size > 0) {
        onStatusMessage?.('Saving unsaved projects before logout...');
        await saveAllDirtyProjects(token);
      }
      resetAll();
    });
  };

  return (
    <header className="app-header">
      <div className="header-left">
        <span className="brand-mark">PP</span>
        <h1 className="project-title">
          {activeProject ? activeProject.name : 'Project Planning Studio'}
        </h1>
        {isDirty && <span className="unsaved-pill">Unsaved</span>}
      </div>

      <div className="header-right">
        {activeProject && (
          <button
            type="button"
            className="btn btn-header"
            onClick={() => switchProject(null)}
          >
            All Projects
          </button>
        )}

        {openList.length > 1 && (
          <select
            aria-label="Switch open project"
            className="project-switcher"
            value={activeProjectId ?? ''}
            onChange={(e) => switchProject(e.target.value || null)}
          >
            {openList.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {dirtyIds.has(p.id) ? ' *' : ''}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          className="btn btn-header"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
        >
          {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
        </button>

        <button type="button" className="btn btn-header" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </header>
  );
};
