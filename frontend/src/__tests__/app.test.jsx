import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ListingCard } from '../components/listings/ListingCard';
import { StatusBadge } from '../components/ui';
import { LISTING_STATUS_META } from '../utils/constants';
import {
  detectPossibleContactInText,
  getPasswordChecklist,
  getPasswordStrength,
  loginFormSchema,
  registerFormSchema,
} from '../utils/validators';
import { formatRelativeTime } from '../utils/formatters';
import { HelpPage, SafetyPage } from '../pages/public/StaticPages';
import { ForbiddenPage, NotFoundPage, SessionExpiredPage } from '../pages/public/StatusErrorPages';
import RegisterPage from '../pages/auth/RegisterPage';
import LoginPage from '../pages/auth/LoginPage';
import { ToastProvider } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';

const renderWithProviders = (ui, authOverrides = {}) => {
  const authValue = {
    user: null,
    loading: false,
    isStaff: false,
    isAdmin: false,
    suspendedNotice: '',
    login: vi.fn().mockResolvedValue({ id: 'u1', displayName: 'Alice' }),
    register: vi.fn().mockResolvedValue({ id: 'u1', displayName: 'Alice' }),
    logout: vi.fn(),
    ...authOverrides,
  };
  return {
    authValue,
    ...render(
      <MemoryRouter>
        <ToastProvider>
          <AuthContext.Provider value={authValue}>{ui}</AuthContext.Provider>
        </ToastProvider>
      </MemoryRouter>
    ),
  };
};

describe('Lost & Found Frontend Unit & Component Tests', () => {
  it('validates password strength, checklist, and registration schema with varied character combinations', () => {
    expect(getPasswordStrength('weak').label).toBe('Weak');
    expect(getPasswordStrength('Strong@Password123!').label).toBe('Strong');

    const checklist = getPasswordChecklist('Abc123!@#x');
    expect(checklist.every((c) => c.met)).toBe(true);

    // Unchecked acceptTerms shows friendly custom message
    const noTerms = registerFormSchema.safeParse({
      displayName: 'Alice Khan',
      email: 'alice@example.com',
      password: 'Strong@Password123',
      confirmPassword: 'Strong@Password123',
      acceptTerms: false,
    });
    expect(noTerms.success).toBe(false);
    expect(noTerms.error.issues[0].message).toBe(
      'You must accept the Terms of Service and Privacy Policy.'
    );

    // Trims and lowercases mixed-case email with leading/trailing spaces
    const good = registerFormSchema.safeParse({
      displayName: '  Alice Khan  ',
      email: '  ALICE.Khan@Example.COM  ',
      password: 'My<Secr3t>&"Pass!99',
      confirmPassword: 'My<Secr3t>&"Pass!99',
      acceptTerms: true,
    });
    expect(good.success).toBe(true);
    expect(good.data.displayName).toBe('Alice Khan');
    expect(good.data.email).toBe('alice.khan@example.com');

    // Login schema also trims & lowercases email
    const loginGood = loginFormSchema.safeParse({
      email: '  USER@Example.COM ',
      password: 'AnyPassword1!',
    });
    expect(loginGood.success).toBe(true);
    expect(loginGood.data.email).toBe('user@example.com');
  });

  it('RegisterPage shows inline validation on empty submit, toggles password visibility, and submits valid data', async () => {
    const { authValue } = renderWithProviders(<RegisterPage />);

    // Submit empty form -> inline errors displayed
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    await waitFor(() => {
      expect(screen.getByText(/Display name must be 2 to 50 characters/i)).toBeInTheDocument();
      expect(screen.getByText(/Please enter a valid email address/i)).toBeInTheDocument();
      expect(screen.getByText(/You must accept the Terms of Service/i)).toBeInTheDocument();
    });

    // Fill valid values with mixed case + spaces + symbols
    fireEvent.change(screen.getByLabelText(/display name/i), { target: { value: '  Tariq Mahmood  ' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: '  Tariq.M@Example.COM ' } });

    const passInput = screen.getByLabelText(/^password/i);
    const confirmInput = screen.getByLabelText(/confirm password/i);
    fireEvent.change(passInput, { target: { value: 'Tariq#Secure2026!' } });
    fireEvent.change(confirmInput, { target: { value: 'Tariq#Secure2026!' } });

    // Password show/hide toggle works
    const toggleBtns = screen.getAllByRole('button', { name: /show password/i });
    fireEvent.click(toggleBtns[0]);
    expect(passInput).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(authValue.register).toHaveBeenCalledWith({
        displayName: 'Tariq Mahmood',
        email: 'tariq.m@example.com',
        password: 'Tariq#Secure2026!',
        confirmPassword: 'Tariq#Secure2026!',
        acceptTerms: true,
      });
    });
  });

  it('LoginPage validates empty fields and submits normalized email', async () => {
    const { authValue } = renderWithProviders(<LoginPage />);

    fireEvent.click(screen.getByRole('button', { name: /log in/i }));
    await waitFor(() => {
      expect(screen.getByText(/Enter a valid email address/i)).toBeInTheDocument();
      expect(screen.getByText(/Password is required/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: ' AYESHA@DEMO.LOCAL ' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'Demo@12345!' } });
    fireEvent.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => {
      expect(authValue.login).toHaveBeenCalledWith({
        email: 'ayesha@demo.local',
        password: 'Demo@12345!',
      });
    });
  });

  it('detects contact info in messages per FR-MSG-08', () => {
    expect(detectPossibleContactInText('Call me at +92 300 1234567')).toBe(true);
    expect(detectPossibleContactInText('Email me user@example.com')).toBe(true);
    expect(detectPossibleContactInText('Meet at the library main desk at 3 PM')).toBe(false);
  });

  it('renders ListingCard, StatusBadge, and error status pages with safe navigation links', () => {
    const sample = {
      id: '123',
      slug: 'black-wallet-123',
      type: 'found',
      status: 'active',
      title: 'Black leather wallet',
      category: { id: 'c1', name: 'Wallets and Cards' },
      location: { city: 'Hyderabad', area: 'Latifabad' },
      createdAt: new Date().toISOString(),
      eventDate: '2026-12-01',
    };

    render(
      <MemoryRouter>
        <ListingCard listing={sample} />
        <StatusBadge status="claim_pending" metaMap={LISTING_STATUS_META} />
        <NotFoundPage />
        <ForbiddenPage />
        <SessionExpiredPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Black leather wallet')).toBeInTheDocument();
    expect(screen.getByText('Found')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Claim pending')).toBeInTheDocument();
    expect(screen.getByText(/404/)).toBeInTheDocument();
    expect(screen.getByText(/403/)).toBeInTheDocument();
    expect(screen.getByText(/Your session has expired/i)).toBeInTheDocument();
  });

  it('renders HelpPage with at least 12 expandable FAQ accordions (FR-PUB-08) and SafetyPage rules (FR-PUB-06)', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <HelpPage />
          <SafetyPage />
        </ToastProvider>
      </MemoryRouter>
    );

    const faqButtons = screen.getAllByRole('button');
    expect(faqButtons.length).toBeGreaterThanOrEqual(12);
    fireEvent.click(faqButtons[1]);
    expect(faqButtons[1]).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Meet in a public, well-lit place/i)).toBeInTheDocument();
  });

  it('formats relative time cleanly', () => {
    expect(formatRelativeTime(new Date().toISOString())).toBe('just now');
    expect(formatRelativeTime(new Date(Date.now() - 3 * 3600 * 1000).toISOString())).toBe('3h ago');
  });
});
