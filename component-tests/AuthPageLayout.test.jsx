// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import AuthPageLayout, { AuthField, AuthMessage } from '../AuthPageLayout.jsx';

afterEach(cleanup);

describe('AuthPageLayout', () => {
  it('renders its heading, supporting copy, content, and footer', () => {
    render(
      <AuthPageLayout
        title="Welcome back"
        subtitle="Sign in to continue"
        footer={<a href="/register">Create an account</a>}
      >
        <button type="button">Sign in</button>
      </AuthPageLayout>
    );

    expect(screen.getByRole('img', { name: 'Isle' })).toHaveAttribute('src', '/isle-ai-logo.png');
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText('Sign in to continue')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register');
  });

  it('uses form copy overrides and compact styling', () => {
    const { container } = render(
      <AuthPageLayout
        title="Ignored title"
        subtitle="Ignored subtitle"
        formTitle="Reset password"
        formSubtitle="Choose a new password"
        compact
      >
        <span>Form content</span>
      </AuthPageLayout>
    );

    expect(screen.getByRole('heading', { name: 'Reset password' })).toBeInTheDocument();
    expect(screen.getByText('Choose a new password')).toBeInTheDocument();
    expect(screen.queryByText('Ignored title')).not.toBeInTheDocument();
    expect(container.firstChild).toHaveClass('auth-page--compact');
  });
});

describe('authentication form helpers', () => {
  it('associates an AuthField label with its input and shows a hint', () => {
    render(
      <AuthField label="Email address" htmlFor="email" hint="We will never share it.">
        <input id="email" type="email" />
      </AuthField>
    );

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('type', 'email');
    expect(input.closest('label')).toHaveTextContent('Email address');
    expect(screen.getByText('We will never share it.')).toBeInTheDocument();
  });

  it('renders an AuthMessage with the requested tone', () => {
    render(<AuthMessage tone="success">Password changed</AuthMessage>);

    expect(screen.getByText('Password changed')).toHaveClass('auth-message--success');
  });
});
