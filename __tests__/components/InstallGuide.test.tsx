import React from 'react';
import { afterEach, describe, expect, it } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { InstallGuideContent, InstallGuideHost } from '../../src/components/InstallGuide';
import { openInstallGuide, readInstallPrefs } from '../../src/services/installPrompt';
import { useInstallStore } from '../../src/store/useInstallStore';
import type { InstallEnvironment } from '../../src/utils/installEnvironment';

const base: InstallEnvironment = {
  case: 'iosSafari',
  platform: 'ios',
  tablet: false,
  inAppName: null,
  inAppHasOpenInBrowser: false,
  browserName: null,
};

const renderCase = (env: Partial<InstallEnvironment>, promptAvailable = false) =>
  render(<InstallGuideContent env={{ ...base, ...env }} promptAvailable={promptAvailable} onInstalled={() => {}} />);

afterEach(() => {
  localStorage.removeItem('installGuidePrefs');
  useInstallStore.setState({ guideSource: null, promptAvailable: false, installedNow: false });
});

describe('InstallGuideContent', () => {
  it('iPhone Safari: Share → Add to Home Screen → Add', () => {
    renderCase({ case: 'iosSafari' });
    expect(screen.getByText('Toque em Compartilhar')).toBeTruthy();
    expect(screen.getByText('Escolha "Adicionar à Tela de Início"')).toBeTruthy();
    expect(screen.getByText('Toque em "Adicionar"')).toBeTruthy();
  });

  it('iPhone Chrome: Safari is the main path (copy link), the share menu only a side note', () => {
    renderCase({ case: 'iosOther', browserName: 'Chrome' });
    expect(screen.getByText('Instale pelo Safari')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copiar link' })).toBeTruthy();
    expect(screen.getByText('Abra o Safari e cole o link')).toBeTruthy();
    expect(screen.getByText(/Se no Chrome aparecer "Adicionar à Tela de Início"/)).toBeTruthy();
  });

  it('Instagram on iPhone: open in Safari via ⋯, or copy the link', () => {
    renderCase({ case: 'inApp', inAppName: 'Instagram', inAppHasOpenInBrowser: true });
    expect(screen.getByText('O navegador do Instagram não deixa instalar apps.')).toBeTruthy();
    expect(screen.getByText('Toque em ⋯ no canto da tela e escolha "Abrir no navegador".')).toBeTruthy();
    expect(screen.getByText('Ou copie o link e cole no Safari.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copiar link' })).toBeTruthy();
  });

  it('unknown in-app browser on Android: no menu promise, copy into Chrome', () => {
    renderCase({ case: 'inApp', platform: 'android' });
    expect(screen.queryByText(/Abrir no navegador/)).toBeNull();
    expect(screen.getByText('Copie o link e cole no Chrome.')).toBeTruthy();
  });

  it('Android with the prompt: our "Instalar FIT" button', () => {
    renderCase({ case: 'androidPrompt', platform: 'android' });
    expect(screen.getByRole('button', { name: 'Instalar FIT' })).toBeTruthy();
  });

  it('Android without the prompt: menu ⋮', () => {
    renderCase({ case: 'androidManual', platform: 'android' });
    expect(screen.getByText('Toque no menu ⋮ do navegador')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Instalar FIT' })).toBeNull();
  });

  it('computer: points to the phone, or offers the browser install when available', () => {
    const { unmount } = renderCase({ case: 'desktop', platform: 'desktop' });
    expect(screen.getByText('Para instalar, abra o FIT no navegador do celular.')).toBeTruthy();
    unmount();
    renderCase({ case: 'desktop', platform: 'desktop' }, true);
    expect(screen.getByRole('button', { name: 'Instalar FIT' })).toBeTruthy();
  });
});

describe('InstallGuideHost', () => {
  it('after a workout: "Agora não" postpones it', () => {
    render(<InstallGuideHost />);
    act(() => openInstallGuide('workout'));
    fireEvent.click(screen.getByRole('button', { name: 'Agora não' }));
    expect(useInstallStore.getState().guideSource).toBeNull();
    expect(readInstallPrefs().snoozedAt).toEqual(expect.any(Number));
    expect(readInstallPrefs().never).toBe(false);
  });

  it('after a workout: "Não mostrar mais" turns it off', () => {
    render(<InstallGuideHost />);
    act(() => openInstallGuide('workout'));
    fireEvent.click(screen.getByRole('button', { name: 'Não mostrar mais' }));
    expect(readInstallPrefs().never).toBe(true);
  });

  it('from Settings: just "Fechar", nothing postponed', () => {
    render(<InstallGuideHost />);
    act(() => openInstallGuide('settings'));
    expect(screen.queryByRole('button', { name: 'Agora não' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(useInstallStore.getState().guideSource).toBeNull();
    expect(readInstallPrefs()).toEqual({ snoozedAt: null, never: false });
  });
});
