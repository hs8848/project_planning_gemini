import React, { useRef, useState } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useProject } from '../context/ProjectContext';
import { formatSp } from '../utils/formatters';

export const CapacityTab: React.FC = () => {
  const { token } = useAuth();
  const { activeProject, setCapacity } = useProject();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  if (!activeProject) return null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !token) return;

    if (activeProject.capacity.length > 0 || activeProject.allocations.length > 0) {
      const confirmed = window.confirm(
        'Uploading a new Capacity CSV will replace the existing capacity data for this project. Continue?',
      );
      if (!confirmed) return;
    }

    setMessage(null);
    setUploading(true);
    try {
      const res = await apiClient.uploadCapacityCsv(token, activeProject.id, file);
      setCapacity(res.sprints);
      const extNote =
        res.extendedCount > 0 ? ` Extended ${res.extendedCount} sprint(s) through year-end.` : '';
      const skipNote = res.skippedRows > 0 ? ` Skipped ${res.skippedRows} invalid row(s).` : '';
      setMessage({
        type: 'success',
        text: `Loaded ${res.sprints.length} sprints.${extNote}${skipNote}`,
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to upload Capacity CSV',
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="tab-page">
      <div className="upload-bar">
        <div>
          <h2>Capacity CSV Upload</h2>
          <p className="upload-hint">
            Required columns: Sprint, Sprint Start Date, Sprint End Date, BA SP, Dev SP, QA SP.
            Missing sprints are extended through the end of the year using the last known capacity.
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
            {uploading ? 'Uploading...' : 'Upload Capacity CSV'}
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

      {activeProject.capacity.length === 0 ? (
        <div className="empty-state">
          <h3>No capacity data uploaded</h3>
          <p>Upload a Capacity CSV file to populate the full-year sprint schedule.</p>
        </div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sprint</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th className="num-col">BA SP</th>
                <th className="num-col">Dev SP</th>
                <th className="num-col">QA SP</th>
                <th className="num-col">Total SP</th>
              </tr>
            </thead>
            <tbody>
              {activeProject.capacity.map((sprint) => (
                <tr key={sprint.sprintCode}>
                  <td>
                    <strong>{sprint.sprintCode}</strong>
                    {sprint.extended && <span className="badge-extended">Extended</span>}
                  </td>
                  <td>{sprint.startDate}</td>
                  <td>{sprint.endDate}</td>
                  <td className="num-col">{formatSp(sprint.baSp)}</td>
                  <td className="num-col">{formatSp(sprint.devSp)}</td>
                  <td className="num-col">{formatSp(sprint.qaSp)}</td>
                  <td className="num-col">
                    <strong>{formatSp(sprint.totalSp)}</strong>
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
