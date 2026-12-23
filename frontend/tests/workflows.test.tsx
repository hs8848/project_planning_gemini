import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { ProjectData, ProjectSummary } from '../src/types';

function mockJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const emptyProject: ProjectData = {
  id: 'new-proj',
  name: 'New Project',
  createdAt: '04-Jan-27',
  updatedAt: '04-Jan-27',
  version: '20270104_090000_000',
  capacity: [],
  estimates: [],
  allocations: [],
};

const uploadedCapacity = {
  sprints: [
    {
      sprintNumber: 1,
      sprintCode: 'S-001',
      startDate: '04-Jan-27',
      endDate: '15-Jan-27',
      baSp: 3,
      devSp: 5,
      qaSp: 3,
      totalSp: 11,
      extended: false,
    },
    {
      sprintNumber: 2,
      sprintCode: 'S-002',
      startDate: '18-Jan-27',
      endDate: '29-Jan-27',
      baSp: 3,
      devSp: 5,
      qaSp: 3,
      totalSp: 11,
      extended: true,
    },
  ],
  extendedCount: 1,
  skippedRows: 0,
};

const uploadedEstimates = {
  estimates: [
    {
      stream: 'FX',
      featureId: '20001',
      feature: 'FX Position Report',
      baSp: 2,
      devSp: 3,
      qaSp: 1,
      totalEffortEstimate: 6,
    },
  ],
  headerRow: 2,
  skippedRows: 1,
};

const summary: ProjectSummary = {
  id: 'new-proj',
  name: 'New Project',
  createdAt: '04-Jan-27',
  updatedAt: '04-Jan-27',
  latestVersion: '20270104_090000_000',
  versionCount: 1,
  versions: [
    {
      version: '20270104_090000_000',
      savedAt: '04-Jan-27 09:00:00',
      fileName: '20270104_090000_000.json',
    },
  ],
};

describe('CSV uploads, project creation, switching, and plan import', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('creates project, uploads capacity & estimates CSVs with replace confirm, and imports plan JSON', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('confirm', vi.fn(() => true));

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/auth/login')) {
          return mockJsonResponse({ token: 'tok-xyz', userId: 'user' });
        }
        if (url.endsWith('/api/projects') && (!init?.method || init.method === 'GET')) {
          return mockJsonResponse([summary]);
        }
        if (url.endsWith('/api/projects') && init?.method === 'POST') {
          return mockJsonResponse(emptyProject, 201);
        }
        if (url.endsWith('/capacity/upload')) {
          return mockJsonResponse(uploadedCapacity);
        }
        if (url.endsWith('/estimates/upload')) {
          return mockJsonResponse(uploadedEstimates);
        }
        if (url.endsWith('/api/projects/import')) {
          return mockJsonResponse({
            ...emptyProject,
            id: 'imported',
            name: 'Imported Project',
            capacity: uploadedCapacity.sprints,
            estimates: uploadedEstimates.estimates,
          });
        }
        if (url.endsWith('/api/auth/logout')) {
          return mockJsonResponse({ status: 'logged_out' });
        }
        return mockJsonResponse({}, 404);
      }),
    );

    const { container } = render(<App />);

    // Login
    await user.type(screen.getByLabelText('User ID'), 'user');
    await user.type(screen.getByLabelText('Password'), 'password');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => expect(screen.getByText('Create New Project')).toBeInTheDocument());

    // Create new project
    await user.type(screen.getByLabelText('Project Name'), 'New Project');
    await user.click(screen.getByRole('button', { name: 'Create Project' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Plan' })).toBeInTheDocument());
    expect(screen.getByText('No sprints loaded')).toBeInTheDocument();
    expect(screen.getByText('No tasks uploaded')).toBeInTheDocument();

    // Capacity tab upload (first time + replace with confirm)
    await user.click(screen.getByRole('tab', { name: 'Capacity' }));
    expect(screen.getByText('No capacity data uploaded')).toBeInTheDocument();
    const capInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(capInput, {
      target: { files: [new File(['csv'], 'cap.csv', { type: 'text/csv' })] },
    });
    await waitFor(() => expect(screen.getByText(/Loaded 2 sprints/i)).toBeInTheDocument());
    expect(screen.getByText('Extended')).toBeInTheDocument();

    // Replace existing capacity triggers confirm
    fireEvent.change(capInput, {
      target: { files: [new File(['csv'], 'cap2.csv', { type: 'text/csv' })] },
    });
    await waitFor(() => expect(window.confirm).toHaveBeenCalledTimes(1));

    // Estimates tab upload (first time + replace with confirm)
    await user.click(screen.getByRole('tab', { name: 'Estimates' }));
    expect(screen.getByText('No feature estimates uploaded')).toBeInTheDocument();
    const estInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(estInput, {
      target: { files: [new File(['csv'], 'est.csv', { type: 'text/csv' })] },
    });
    await waitFor(() => expect(screen.getByText(/Loaded 1 features/i)).toBeInTheDocument());
    expect(screen.getByText('FX Position Report')).toBeInTheDocument();

    // Replace existing estimates triggers confirm
    fireEvent.change(estInput, {
      target: { files: [new File(['csv'], 'est2.csv', { type: 'text/csv' })] },
    });
    await waitFor(() => expect(window.confirm).toHaveBeenCalledTimes(2));

    // Switch back to Plan tab and Load Plan JSON
    await user.click(screen.getByRole('tab', { name: 'Plan' }));
    const planInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(planInput, {
      target: { files: [new File(['{}'], 'plan.json', { type: 'application/json' })] },
    });
    await waitFor(() =>
      expect(screen.getByText(/Loaded plan "Imported Project"/i)).toBeInTheDocument(),
    );

    // Project switcher visible when >1 open project
    const switcher = screen.getByRole('combobox', { name: 'Switch open project' });
    await user.selectOptions(switcher, 'new-proj');
    expect(screen.getByRole('heading', { name: 'New Project' })).toBeInTheDocument();

    // Return to All Projects
    await user.click(screen.getByRole('button', { name: 'All Projects' }));
    expect(screen.getByText('Projects Workspace')).toBeInTheDocument();
  });
});
