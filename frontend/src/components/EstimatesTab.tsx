import React, { useRef, useState } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useProject } from '../context/ProjectContext';
import { formatSp } from '../utils/formatters';

export const EstimatesTab: React.FC = () => {
  const { token } = useAuth();
  const { activeProject, setEstimates } = useProject();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  if (!activeProject) return null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !token) return;

    const hasExisting = activeProject.estimates.length > 0 || activeProject.allocations.length > 0;
    if (hasExisting) {
      const confirmed = window.confirm(
        'Uploading a new Estimates CSV will replace the existing estimates and clear current allocations. Continue?',
      );
      if (!confirmed) return;
    }

    setMessage(null);
    setUploading(true);
    try {
      const res = await apiClient.uploadEstimatesCsv(token, activeProject.id, file);
      setEstimates(res.estimates, hasExisting);
      const skipNote = res.skippedRows > 0 ? ` Ignored ${res.skippedRows} invalid row(s).` : '';
      setMessage({
        type: 'success',
        text: `Loaded ${res.estimates.length} features (header detected on row ${res.headerRow}).${skipNote}`,
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to upload Estimates CSV',
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="tab-page">
      <div className="upload-bar">
        <div>
          <h2>Feature Estimates CSV Upload</h2>
          <p className="upload-hint">
            Required columns: Stream, Feature ID, Feature, BA SP, Dev SP, QA SP, Total Effort
            Estimate. Headers may be on row 1, 2, or 3. Blank SP values default to 0.
          </p>
        </div>
        <div>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleUpload}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? 'Uploading...' : 'Upload Estimates CSV'}
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`alert ${message.type === 'success' ? 'alert-success' : 'alert-error'}`}
          role="status"
        >
          {message.text}
        </div>
      )}

      {activeProject.estimates.length === 0 ? (
        <div className="empty-state">
          <h3>No feature estimates uploaded</h3>
          <p>
            Upload a Feature Estimates CSV file here. Features will automatically appear in the
            Tasks section of the Plan tab.
          </p>
        </div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Stream</th>
                <th>Feature ID</th>
                <th>Feature</th>
                <th className="num-col">BA SP</th>
                <th className="num-col">Dev SP</th>
                <th className="num-col">QA SP</th>
                <th className="num-col">Total Effort Estimate</th>
              </tr>
            </thead>
            <tbody>
              {activeProject.estimates.map((est) => (
                <tr key={est.featureId}>
                  <td>{est.stream}</td>
                  <td>{est.featureId}</td>
                  <td>{est.feature}</td>
                  <td className="num-col">{formatSp(est.baSp)}</td>
                  <td className="num-col">{formatSp(est.devSp)}</td>
                  <td className="num-col">{formatSp(est.qaSp)}</td>
                  <td className="num-col">
                    <strong>{formatSp(est.totalEffortEstimate)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
