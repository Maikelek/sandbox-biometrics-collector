import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import api from '../../api';
import i18n from '../../i18n';
import AdminReviews from './AdminReviews';
import AdminReviewDetail from './AdminReviewDetail';

jest.mock('../../api', () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn() },
  API_URL: 'http://api.test',
  setUnauthorizedHandler: jest.fn(),
}));
jest.mock('../../components/AdminLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useParams: () => ({ id: '4' }),
}));

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => jest.clearAllMocks());

const row = (over) => ({
  id: 1, user: { id: 2, name: 'Eva' }, problem: { id: 3, name: 'Sum' }, verdict: 'suspicious',
  score: 3, threshold: 1.2, createdAt: '2026-12-01T10:00:00Z', status: 'retest_pending', hasRetest: false, ...over,
});

test('queue shows retest chips and switches the sort order', async () => {
  api.get.mockResolvedValue({ data: { total: 2, reviews: [row(), row({ id: 2, hasRetest: true })] } });
  render(<MemoryRouter><AdminReviews /></MemoryRouter>);
  expect(await screen.findByText(i18n.t('admin.reviews.retestWaiting'))).toBeInTheDocument();
  expect(screen.getByText(i18n.t('admin.reviews.retestDone'))).toBeInTheDocument();
  expect(api.get).toHaveBeenLastCalledWith('/admin/reviews', { params: { status: 'open', page: 1, sort: 'score' } });

  await userEvent.setup().click(screen.getByRole('button', { name: i18n.t('admin.reviews.sort.date') }));
  await waitFor(() => expect(api.get).toHaveBeenLastCalledWith(
    '/admin/reviews', { params: { status: 'open', page: 1, sort: 'date' } }));
});

const detail = {
  id: 4, user: { id: 2, name: 'Eva' }, problem: { id: 3, name: 'Sum' }, verdict: 'suspicious', score: 3,
  threshold: 1.2, createdAt: '2026-12-01T10:00:00Z', status: 'retest_pending', keystrokes: 400,
  explanation: null, decision: 'retest', note: null, decidedAt: '2026-12-02T10:00:00Z',
  decidedBy: { id: 1, name: 'Teacher' }, retestProblem: { id: 5, name: 'Max' },
  history: [
    { id: 1, decision: 'other', note: 'talked to Eva', decidedAt: '2026-12-01T12:00:00Z', decidedBy: { id: 1, name: 'Teacher' }, retestProblem: null },
    { id: 2, decision: 'retest', note: null, decidedAt: '2026-12-02T10:00:00Z', decidedBy: { id: 1, name: 'Teacher' }, retestProblem: { id: 5, name: 'Max' } },
  ],
  profileSummary: { sampleCount: 4, calibrationCount: 3, calibrationKeystrokes: 950, calibrated: true },
};

test('detail shows the decision history and preselects no decision', async () => {
  api.get.mockImplementation((url) => (url === '/admin/review/4'
    ? Promise.resolve({ data: detail })
    : Promise.resolve({ data: { total: 0, problems: [] } })));
  render(<MemoryRouter><AdminReviewDetail /></MemoryRouter>);
  expect(await screen.findByText(i18n.t('admin.reviews.historyTitle'))).toBeInTheDocument();
  expect(screen.getByText('talked to Eva')).toBeInTheDocument();
  expect(screen.getByText(/Teacher: other/)).toBeInTheDocument();

  const save = screen.getByRole('button', { name: i18n.t('admin.reviews.submit') });
  expect(save).toBeDisabled();
  screen.getAllByRole('radio').forEach((r) => expect(r).not.toBeChecked());
  await userEvent.setup().click(screen.getByLabelText(i18n.t('admin.reviews.other')));
  expect(save).toBeEnabled();
});
