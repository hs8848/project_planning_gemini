import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useProject } from '../context/ProjectContext';

export const HomePage: React.FC = () => {
  const { token } = useAuth();
  const { savedProjects, refreshProjects, createProject, openProject, importProjectFile } =
    useProject();
  const [newName, setNewName] = useState('');
  const [selectedVersions, setSelectedVersions] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (token) {
      refreshProjects(token).catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load projects');
      });
    }
  }, [token, refreshProjects]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newName.trim()) return;
    setError(null);
    setBusy(true);
    try {
      await createProject(token, newName.trim());
      setNewName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create project');
    } finally {
      setBusy(false);
    }
  };

  const handleOpen = async (projectId: string, version?: string) => {
    if (!token) return;
    setError(null);
    setBusy(true);
    try {
      await openProject(token, projectId, version);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open project');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setError(null);
    setBusy(true);
    try {
      await importProjectFile(token, file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid project JSON file');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="home-container">
      <h1 style={{ margin: '0 0 6px', fontSize: 22 }}>Projects Workspace</h1>
      <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)' }}>
        Create a new project or resume a previously saved version.
      </p>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="home-grid">
        <section className="panel-card">
          <h2>Create New Project</h2>
          <form onSubmit={handleCreate}>
            <div className="form-field">
              <label htmlFor="project-name">Project Name</label>
              <input
                id="project-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. FY27 Core Banking Plan"
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy || !newName.trim()}>
              Create Project
            </button>
          </form>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '20px 0' }} />

          <h2>Load Plan File</h2>
          <p className="upload-hint" style={{ marginBottom: 10 }}>
            Import a saved project `.json` snapshot to populate all tabs.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
          >
            Load Plan JSON
          </button>
        </section>

        <section className="panel-card">
          <h2>Saved Projects ({savedProjects.length})</h2>
          {savedProjects.length === 0 ? (
            <div className="empty-state">
              <h3>No saved projects yet</h3>
              <p>Create your first project on the left to get started.</p>
            </div>
          ) : (
            savedProjects.map((proj) => {
              const selectedVer = selectedVersions[proj.id] ?? proj.latestVersion;
              return (
                <div className="project-list-item" key={proj.id}>
                  <div className="project-list-header">
                    <div>
                      <strong>{proj.name}</strong>
                      <div className="project-meta">
                        Updated: {proj.updatedAt} &middot; {proj.versionCount} saved version
                        {proj.versionCount === 1 ? '' : 's'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleOpen(proj.id, selectedVer)}
                      disabled={busy}
                    >
                      Open
                    </button>
                  </div>
                  {proj.versions.length > 0 && (
                    <div className="version-row">
                      <label htmlFor={`ver-${proj.id}`} style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Version:
                      </label>
                      <select
                        id={`ver-${proj.id}`}
                        value={selectedVer}
                        onChange={(e) =>
                          setSelectedVersions((prev) => ({ ...prev, [proj.id]: e.target.value }))
                        }
                      >
                        {proj.versions.map((v, idx) => (
                          <option key={v.version} value={v.version}>
                            {v.savedAt} {idx === 0 ? '(Latest)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
};
