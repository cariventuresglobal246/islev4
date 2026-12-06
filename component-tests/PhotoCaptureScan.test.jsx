// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PhotoCaptureScan from '../PhotoCaptureScan';
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe('photo camera privacy', () => {
  it('asks for camera permission only after a click, never requests audio, and stops tracks on close', async () => {
    const stop = vi.fn(); const stream = { getTracks: () => [{ stop }] };
    const getUserMedia = vi.fn(async () => stream);
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
    render(<PhotoCaptureScan onResult={vi.fn()} />);
    expect(getUserMedia).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Open camera' }));
    await waitFor(() => expect(screen.getByLabelText('Camera preview')).toBeInTheDocument());
    expect(getUserMedia).toHaveBeenCalledWith({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    fireEvent.click(screen.getByRole('button', { name: 'Close camera' }));
    expect(stop).toHaveBeenCalledOnce();
  });
  it('stops camera tracks if the user leaves while the permission request is pending', async () => {
    let resolve; const stop = vi.fn();
    const getUserMedia = vi.fn(() => new Promise((done) => { resolve = done; }));
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
    const view = render(<PhotoCaptureScan onResult={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open camera' }));
    view.unmount(); resolve({ getTracks: () => [{ stop }] });
    await waitFor(() => expect(stop).toHaveBeenCalledOnce());
  });
  it('shows camera denial inline and keeps file capture available', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn(async () => { throw new Error('Permission denied'); }) } });
    render(<PhotoCaptureScan onResult={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open camera' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Permission denied');
    expect(screen.getByLabelText('Take photo or choose image')).toBeEnabled();
  });
});
