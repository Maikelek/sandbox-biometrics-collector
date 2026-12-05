import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import api from '../api';
import i18n from '../i18n';
import Problems from './Problems';

jest.mock('../api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
  API_URL: 'http://api.test',
  setUnauthorizedHandler: jest.fn(),
}));
jest.mock('../components/NavBar', () => () => null);

let mockUser = { id: 1, consent: 1, isAdmin: false };
jest.mock('../context/UserContext', () => ({ useUser: () => ({ user: mockUser }) }));

const problem = (over) => ({
  id: 1, name: 'Sum', difficulty: 'Easy', tags: '', collects: true,
  isCalibration: false, locked: false, lockReason: null, ...over,
});

const CALIBRATED = { done: 3, required: 3, keystrokes: 950, requiredKeystrokes: 900 };

const mockApi = ({ problems, calibration, supervision = { active: false }, retestPending = false }) => {
  api.get.mockImplementation((url) => {
    if (url === '/problem') {
      return Promise.resolve({ data: { total: problems.length, problems, done: [], calibration, retestPending } });
    }
    if (url === '/supervision/me') {
      return Promise.resolve({ data: typeof supervision === 'function' ? supervision() : supervision });
    }
    return Promise.reject(new Error(`unexpected ${url}`));
  });
};

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { id: 1, consent: 1, isAdmin: false };
  window.matchMedia = () => ({
    matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  });
});

const renderPage = () => render(<MemoryRouter><Problems /></MemoryRouter>);

test('shows lock reason for locked task', async () => {
  mockUser = { id: 1, consent: 0, isAdmin: false };
  mockApi({
    problems: [problem({ locked: true, lockReason: 'noConsent' })],
    calibration: { done: 0, required: 3, keystrokes: 0, requiredKeystrokes: 900 },
  });
  renderPage();
  expect(await screen.findByText(i18n.t('lock.noConsent'))).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /sum/i })).toBeNull();
  expect(screen.queryByRole('link', { name: i18n.t('problems.solve') })).toBeNull();
  expect(document.querySelector('[aria-disabled="true"]')).not.toBeNull();
});

test('shows calibration progress and joins a supervised session', async () => {
  mockApi({
    problems: [problem({ isCalibration: true, locked: true, lockReason: 'needsSupervision' })],
    calibration: { done: 1, required: 3, keystrokes: 200, requiredKeystrokes: 900 },
  });
  api.post.mockResolvedValue({ data: { sessionId: 5 } });
  renderPage();
  expect(await screen.findByText(/1\s*\/\s*3/)).toBeInTheDocument();
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(i18n.t('supervision.code_label')), 'ABC123');
  await user.click(screen.getByRole('button', { name: i18n.t('supervision.join') }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/supervision/join', { code: 'ABC123' }));
  await waitFor(() => expect(api.get.mock.calls.filter((c) => c[0] === '/problem').length).toBe(2));
});

test('hides calibration card for admins', async () => {
  mockUser = { id: 1, consent: 1, isAdmin: true };
  mockApi({
    problems: [problem()],
    calibration: { done: 0, required: 3, keystrokes: 0, requiredKeystrokes: 900 },
  });
  renderPage();
  await screen.findByText('Sum');
  expect(screen.queryByText(i18n.t('calibration.title'))).toBeNull();
});

test('calibrated student can still join a supervised window', async () => {
  mockApi({ problems: [problem()], calibration: CALIBRATED });
  api.post.mockResolvedValue({ data: { sessionId: 9 } });
  renderPage();
  await screen.findByText('Sum');
  expect(screen.queryByText(i18n.t('calibration.title'))).toBeNull();
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText(i18n.t('supervision.code_label')), 'XYZ789');
  await user.click(screen.getByRole('button', { name: i18n.t('supervision.join') }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/supervision/join', { code: 'XYZ789' }));
  expect(await screen.findByText(i18n.t('supervision.active'))).toBeInTheDocument();
});

test('pending retest shows a neutral highlight without verdict or score', async () => {
  mockApi({ problems: [problem()], calibration: CALIBRATED, retestPending: true });
  renderPage();
  expect(await screen.findByText(i18n.t('supervision.retest_pending'))).toBeInTheDocument();
  expect(screen.queryByText(/suspicious|score/i)).toBeNull();
});

test('no join widget without consent or for admins', async () => {
  mockUser = { id: 1, consent: 0, isAdmin: false };
  mockApi({ problems: [problem()], calibration: CALIBRATED });
  const { unmount } = renderPage();
  await screen.findByText('Sum');
  expect(screen.queryByLabelText(i18n.t('supervision.code_label'))).toBeNull();
  unmount();

  mockUser = { id: 1, consent: 1, isAdmin: true };
  renderPage();
  await screen.findByText('Sum');
  expect(screen.queryByLabelText(i18n.t('supervision.code_label'))).toBeNull();
});

test('supervision status refreshes on window focus', async () => {
  let active = true;
  mockApi({ problems: [problem()], calibration: CALIBRATED, supervision: () => ({ active }) });
  renderPage();
  expect(await screen.findByText(i18n.t('supervision.active'))).toBeInTheDocument();
  active = false;
  await act(async () => { window.dispatchEvent(new Event('focus')); });
  expect(await screen.findByLabelText(i18n.t('supervision.code_label'))).toBeInTheDocument();
  expect(screen.queryByText(i18n.t('supervision.active'))).toBeNull();
});

test('supervision status refreshes every 30 seconds', async () => {
  jest.useFakeTimers();
  try {
    mockApi({ problems: [problem()], calibration: CALIBRATED });
    renderPage();
    await screen.findByText('Sum');
    const calls = () => api.get.mock.calls.filter((c) => c[0] === '/supervision/me').length;
    const before = calls();
    await act(async () => { jest.advanceTimersByTime(30000); });
    expect(calls()).toBe(before + 1);
  } finally {
    jest.useRealTimers();
  }
});
