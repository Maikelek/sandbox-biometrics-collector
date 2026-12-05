import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import api from '../api';
import i18n from '../i18n';
import Login from './Login';
import { UserProvider } from '../context/UserContext';
import { ThemeProvider } from '../context/ThemeContext';

jest.mock('../api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
  API_URL: 'http://api.test',
  setUnauthorizedHandler: jest.fn(),
}));

const renderLogin = () =>
  render(
    <MemoryRouter>
      <UserProvider>
        <ThemeProvider>
          <Login />
        </ThemeProvider>
      </UserProvider>
    </MemoryRouter>
  );

const fillAndSubmit = async (user) => {
  await user.type(screen.getByLabelText(/e-mail/i), 'student@example.com');
  await user.type(screen.getByLabelText(/^password/i), 'secret123');
  await user.click(screen.getByRole('button', { name: /submit/i }));
};

beforeAll(() => i18n.changeLanguage('en'));

beforeEach(() => {
  jest.clearAllMocks();
  api.get.mockResolvedValue({ data: { user: null } });
  window.matchMedia = window.matchMedia || (() => ({ matches: false }));
});

it('asks for the validation code when the account is not validated', async () => {
  api.post.mockRejectedValueOnce({ response: { status: 403, data: { needsValidation: true } } });
  const user = userEvent.setup();
  renderLogin();

  await fillAndSubmit(user);

  expect(await screen.findByLabelText(/validation code/i)).toBeInTheDocument();
  expect(api.post).toHaveBeenCalledWith('/auth', {
    email: 'student@example.com',
    password: 'secret123',
    validation: undefined,
  });
});

it('shows one generic message for wrong credentials', async () => {
  api.post.mockRejectedValueOnce({ response: { status: 401, data: { message: 'Wrong email or password' } } });
  const user = userEvent.setup();
  renderLogin();

  await fillAndSubmit(user);

  expect(await screen.findByText(/wrong email or password/i)).toBeInTheDocument();
});

it('submits with Enter', async () => {
  api.post.mockResolvedValueOnce({ data: { user: { id: 1, isValid: 1 } } });
  const user = userEvent.setup();
  renderLogin();

  await user.type(screen.getByLabelText(/e-mail/i), 'student@example.com');
  await user.type(screen.getByLabelText(/^password/i), 'secret123{Enter}');

  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
});
