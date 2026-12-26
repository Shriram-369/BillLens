import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, test, expect } from 'vitest';

vi.mock('../services/api', () => ({ authApi: { login: vi.fn(), register: vi.fn() } }));
import { authApi } from '../services/api';
import AuthPage from '../pages/AuthPage';

test('shows the server error for a wrong password and does not sign in', async () => {
  authApi.login.mockRejectedValue({ response: { data: { error: 'Wrong email or password.' } } });
  const onAuth = vi.fn(), user = userEvent.setup();
  render(<AuthPage onAuth={onAuth} />);
  await user.type(screen.getByLabelText(/email/i), 'a@example.com');
  await user.type(screen.getByLabelText(/password/i), 'wrong-password-1');
  await user.click(screen.getByRole('button', { name: /sign in/i }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/wrong email or password/i);
  expect(onAuth).not.toHaveBeenCalled();
});
test('signs in and hands the user to the app', async () => {
  authApi.login.mockResolvedValue({ data: { data: { email: 'a@example.com' } } });
  const onAuth = vi.fn(), user = userEvent.setup();
  render(<AuthPage onAuth={onAuth} />);
  await user.type(screen.getByLabelText(/email/i), 'a@example.com');
  await user.type(screen.getByLabelText(/password/i), 'right-password-1');
  await user.click(screen.getByRole('button', { name: /sign in/i }));
  await vi.waitFor(() => expect(onAuth).toHaveBeenCalledWith({ email: 'a@example.com' }));
});
