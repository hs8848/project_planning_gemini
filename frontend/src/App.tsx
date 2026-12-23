import React, { useRef, useState } from 'react';
import { CapacityTab } from './components/CapacityTab';
import { EstimatesTab } from './components/EstimatesTab';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { LoginPage } from './components/LoginPage';
import { PlanTab } from './components/PlanTab';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProjectProvider, useProject } from './context/ProjectContext';
import { ThemeProvider } from './context/ThemeContext';
import { TabKey } from './types';

const WorkspaceApp: React.FC = () => {
  const { isAuthenticated, token } = useAuth();
  const { activeProject, saveActiveProject, importProjectFile } = useProject();
  const [activeTab, setActiveTab] = useState<TabKey>('plan');
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null,
  );
  const loadInputRef = useRef<HTMLInputElement>(null);

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const handleSave = async () => {
    if (!token || !activeProject) return;
    setNotice(null);
    try {
      const saved = await saveActiveProject(token);
      if (saved) {
        setNotice({
          type: 'success',
          text: `Saved version ${saved.version} to server.`,
        });
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save project',
      });
    }
  };

  const handleLoadPlan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !token) return;
    setNotice(null);
    try {
      const loaded = await importProjectFile(token, file);
      setNotice({
        type: 'success',
        text: `Loaded plan "${loaded.name}" across all tabs.`,
      });
      setActiveTab('plan');
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load plan JSON',
      });
    }
  };

  return (
    <div className="app-shell">
      <Header
        onStatusMessage={(text) => setNotice(text ? { type: 'info', text } : null)}
      />

      {!activeProject ? (
        <HomePage />
      ) : (
        <>
          <nav className="tabs-bar" aria-label="Project sections">
            <div className="tabs-list" role="tablist">
              {(['plan', 'capacity', 'estimates'] as TabKey[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab}
                  className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab(tab);
                    setNotice(null);
                  }}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>

            {activeTab === 'plan' && (
              <div className="tab-actions">
                <input
                  ref={loadInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleLoadPlan}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => loadInputRef.current?.click()}
                >
                  Load Plan
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleSave}>
                  Save
                </button>
              </div>
            )}
          </nav>

          {notice && (
            <div style={{ padding: '10px 20px 0' }}>
              <div
                className={`alert ${
                  notice.type === 'success'
                    ? 'alert-success'
                    : notice.type === 'error'
                      ? 'alert-error'
                      : 'alert-info'
                }`}
                style={{ marginBottom: 0 }}
                role="status"
              >
                {notice.text}
              </div>
            </div>
          )}

          {activeTab === 'plan' && <PlanTab />}
          {activeTab === 'capacity' && <CapacityTab />}
          {activeTab === 'estimates' && <EstimatesTab />}
        </>
      )}
    </div>
  );
};

export const App: React.FC = () => (
  <ThemeProvider>
    <AuthProvider>
      <ProjectProvider>
        <WorkspaceApp />
      </ProjectProvider>
    </AuthProvider>
  </ThemeProvider>
);

export default App;
