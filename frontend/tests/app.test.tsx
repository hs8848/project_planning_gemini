import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { SprintCard } from '../src/components/SprintCard';
import { Allocation, CapacitySprint, ProjectData, ProjectSummary } from '../src/types';

function mockJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const sampleSprint: CapacitySprint = {
  sprintNumber: 1,
  sprintCode: 'S-001',
  startDate: '04-Jan-27',
  endDate: '15-Jan-27',
  baSp: 3,
  devSp: 5,
  qaSp: 3,
  totalSp: 11,
  extended: false,
};

const sampleProject: ProjectData = {
  id: 'alpha',
  name: 'Alpha Plan',
  createdAt: '04-Jan-27',
  updatedAt: '04-Jan-27',
  version: '20270104_100000_000',
  capacity: [sampleSprint],
  estimates: [
    {
      stream: 'Equities',
      featureId: '10001',
      feature: 'Buy and Sell',
      baSp: 2,
      devSp: 5,
      qaSp: 4,
      totalEffortEstimate: 11,
    },
  ],
  allocations: [],
};

const sampleSummary: ProjectSummary = {
  id: 'alpha',
  name: 'Alpha Plan',
  createdAt: '04-Jan-27',
  updatedAt: '04-Jan-27',
  latestVersion: '20270104_100000_000',
  versionCount: 1,
  versions: [
    {
      version: '20270104_100000_000',
      savedAt: '04-Jan-27 10:00:00',
      fileName: '20270104_100000_000.json',
    },
  ],
};

describe('SprintCard component', () => {
  it('renders allocated row, summary badges, and triggers × remove', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    const allocs: Allocation[] = [
      {
        id: 'a1',
        sprintCode: 'S-001',
        stream: 'Equities',
        featureId: '10001',
        feature: 'Buy and Sell',
        skillset: 'BA',
        task: 'Analysis',
        baSp: 2,
        devSp: 0,
        qaSp: 0,
      },
    ];

    render(
      <SprintCard
        sprint={sampleSprint}
        allocations={allocs}
        isDraggingFeature={false}
        onRemoveAllocation={onRemove}
      />,
    );

    expect(screen.getByText('S-001')).toBeInTheDocument();
    expect(screen.getByText('Analysis')).toBeInTheDocument();
    expect(screen.getByText('Effort Estimate Total')).toBeInTheDocument();
    expect(screen.getByText('+1')).toBeInTheDocument();

    const removeBtn = screen.getByRole('button', { name: /Remove Analysis for 10001/i });
    await user.click(removeBtn);
    expect(onRemove).toHaveBeenCalledWith('a1');
  });
});

describe('App end-to-end UI flows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('logs in, toggles theme, opens project, switches tabs, saves, and logs out', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/auth/login')) {
        return mockJsonResponse({ token: 'tok-123', userId: 'user' });
      }
      if (url.endsWith('/api/auth/logout')) {
        return mockJsonResponse({ status: 'logged_out' });
      }
      if (url.endsWith('/api/projects') && (!init?.method || init.method === 'GET')) {
        return mockJsonResponse([sampleSummary]);
      }
      if (url.endsWith('/api/projects') && init?.method === 'POST') {
        return mockJsonResponse({ ...sampleProject, id: 'beta', name: 'Beta Plan' }, 201);
      }
      if (url.includes('/api/projects/alpha/versions/')) {
        return mockJsonResponse(sampleProject);
      }
      if (url.endsWith('/api/projects/alpha') && init?.method === 'PUT') {
        return mockJsonResponse({ ...sampleProject, version: '20270104_120000_000' });
      }
      return mockJsonResponse({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    // Login
    await user.type(screen.getByLabelText('User ID'), 'user');
    await user.type(screen.getByLabelText('Password'), 'password');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => expect(screen.getByText('Projects Workspace')).toBeInTheDocument());
    expect(screen.getByText('Alpha Plan')).toBeInTheDocument();

    // Toggle theme (default light -> dark -> light)
    const themeBtn = screen.getByRole('button', { name: 'Toggle color theme' });
    expect(themeBtn).toHaveTextContent('Dark Mode');
    await user.click(themeBtn);
    expect(themeBtn).toHaveTextContent('Light Mode');

    // Open saved project
    await user.click(screen.getByRole('button', { name: 'Open' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Plan' })).toBeInTheDocument());
    expect(screen.getByText('Buy and Sell')).toBeInTheDocument();

    // Save project from Plan tab
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByText(/Saved version/i)).toBeInTheDocument());

    // Switch to Capacity tab
    await user.click(screen.getByRole('tab', { name: 'Capacity' }));
    expect(screen.getByText('Capacity CSV Upload')).toBeInTheDocument();
    expect(screen.getByText('04-Jan-27')).toBeInTheDocument();

    // Switch to Estimates tab
    await user.click(screen.getByRole('tab', { name: 'Estimates' }));
    expect(screen.getByText('Feature Estimates CSV Upload')).toBeInTheDocument();
    expect(screen.getByText('10001')).toBeInTheDocument();

    // Logout
    await user.click(screen.getByRole('button', { name: 'Logout' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument());
  });

  it('shows login error on invalid credentials', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => mockJsonResponse({ detail: 'Invalid User ID or Password' }, 401)),
    );

    render(<App />);
    await user.type(screen.getByLabelText('User ID'), 'wrong');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid User ID or Password'),
    );
  });
});
