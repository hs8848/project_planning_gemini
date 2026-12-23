import {
  CapacityUploadResponse,
  EstimatesUploadResponse,
  ProjectData,
  ProjectSummary,
  ProjectVersionSummary,
} from '../types';

const API_BASE = '/api';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data && typeof data.detail === 'string') {
        detail = data.detail;
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

function authHeaders(token: string | null, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export const apiClient = {
  async login(userId: string, password: string): Promise<{ token: string; userId: string }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, password }),
    });
    return handleResponse(res);
  },

  async logout(token: string | null): Promise<void> {
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: authHeaders(token),
    });
  },

  async listProjects(token: string): Promise<ProjectSummary[]> {
    const res = await fetch(`${API_BASE}/projects`, {
      headers: authHeaders(token),
    });
    return handleResponse(res);
  },

  async createProject(token: string, name: string): Promise<ProjectData> {
    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: authHeaders(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ name }),
    });
    return handleResponse(res);
  },

  async getProject(token: string, projectId: string): Promise<ProjectData> {
    const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(projectId)}`, {
      headers: authHeaders(token),
    });
    return handleResponse(res);
  },

  async listVersions(token: string, projectId: string): Promise<ProjectVersionSummary[]> {
    const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(projectId)}/versions`, {
      headers: authHeaders(token),
    });
    return handleResponse(res);
  },

  async getProjectVersion(
    token: string,
    projectId: string,
    version: string,
  ): Promise<ProjectData> {
    const res = await fetch(
      `${API_BASE}/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(version)}`,
      { headers: authHeaders(token) },
    );
    return handleResponse(res);
  },

  async saveProject(token: string, project: ProjectData): Promise<ProjectData> {
    const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(project.id)}`, {
      method: 'PUT',
      headers: authHeaders(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(project),
    });
    return handleResponse(res);
  },

  async importProjectJson(token: string, file: File): Promise<ProjectData> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/projects/import`, {
      method: 'POST',
      headers: authHeaders(token),
      body: formData,
    });
    return handleResponse(res);
  },

  async uploadCapacityCsv(
    token: string,
    projectId: string,
    file: File,
  ): Promise<CapacityUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(
      `${API_BASE}/projects/${encodeURIComponent(projectId)}/capacity/upload`,
      {
        method: 'POST',
        headers: authHeaders(token),
        body: formData,
      },
    );
    return handleResponse(res);
  },

  async uploadEstimatesCsv(
    token: string,
    projectId: string,
    file: File,
  ): Promise<EstimatesUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(
      `${API_BASE}/projects/${encodeURIComponent(projectId)}/estimates/upload`,
      {
        method: 'POST',
        headers: authHeaders(token),
        body: formData,
      },
    );
    return handleResponse(res);
  },
};
