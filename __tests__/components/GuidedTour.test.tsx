import React from 'react';
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react';

jest.mock('../../src/services/tours', () => ({
  ...(jest.requireActual('../../src/services/tours') as object),
  saveSeenTours: jest.fn(async () => {}),
}));

import { GuidedTour } from '../../src/components/GuidedTour';
import { useTourStore, useTourTarget } from '../../src/store/useTourStore';
import { useInstallStore } from '../../src/store/useInstallStore';

/** A fake element on screen: the tour measures it. */
const target = { measureInWindow: (cb: (...v: number[]) => void) => cb(20, 100, 200, 60) };

function Targets({ ids }: { ids: string[] }) {
  const refs = ids.map((id) => useTourTarget(id)); // eslint-disable-line react-hooks/rules-of-hooks
  React.useEffect(() => refs.forEach((ref) => ref(target)), []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Lets the tour scroll/measure the target (it waits until the position settles). */
const flush = async () => {
  for (let i = 0; i < 5; i += 1) {
    await act(async () => {
      jest.advanceTimersByTime(150);
    });
  }
};

describe('GuidedTour', () => {
  afterEach(() => {
    jest.useRealTimers();
    useTourStore.setState({ userId: null, seen: null, active: null });
  });

  it('walks through the steps on screen, skipping missing targets, then remembers the tour', async () => {
    jest.useFakeTimers();
    useTourStore.setState({ userId: 5, seen: [], active: null });
    render(
      <>
        <Targets ids={['home.days', 'home.frequency']} />
        <GuidedTour />
      </>,
    );

    act(() => useTourStore.getState().startIfNew('home'));
    await flush();
    expect(screen.getByText('Seus treinos da semana')).toBeTruthy();
    expect(screen.getByText('1 de 2')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    await flush();
    // "Editar treino" has no target on screen: skipped.
    expect(screen.getByText('Frequência')).toBeTruthy();
    expect(screen.getByText('2 de 2')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(useTourStore.getState()).toMatchObject({ active: null, seen: ['home'] });
    expect(screen.queryByText('Frequência')).toBeNull();
  });

  it('"Pular" ends the tour for good', async () => {
    jest.useFakeTimers();
    useTourStore.setState({ userId: 5, seen: [], active: null });
    render(
      <>
        <Targets ids={['home.days']} />
        <GuidedTour />
      </>,
    );
    act(() => useTourStore.getState().startIfNew('home'));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Pular' }));
    expect(useTourStore.getState()).toMatchObject({ active: null, seen: ['home'] });
  });

  it('ends with the optional install step where the app can be installed; "Ver como" opens the guide', async () => {
    jest.useFakeTimers();
    const realUserAgent = navigator.userAgent;
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    });
    try {
      useTourStore.setState({ userId: 5, seen: [], active: null });
      render(
        <>
          <Targets ids={['home.days', 'home.frequency']} />
          <GuidedTour />
        </>,
      );
      act(() => useTourStore.getState().startIfNew('home'));
      await flush();
      expect(screen.getByText('1 de 3')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
      await flush();
      fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
      await flush();
      // Centred bubble, no element to point at.
      expect(screen.getByText('Instale o app')).toBeTruthy();
      expect(screen.getByText('3 de 3')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Ver como' }));
      expect(useTourStore.getState()).toMatchObject({ active: null, seen: ['home'] });
      expect(useInstallStore.getState().guideSource).toBe('tour');
    } finally {
      Object.defineProperty(navigator, 'userAgent', { configurable: true, value: realUserAgent });
      useInstallStore.setState({ guideSource: null });
    }
  });

  it('no install step on a computer (nothing to install there)', async () => {
    jest.useFakeTimers();
    useTourStore.setState({ userId: 5, seen: [], active: null });
    render(
      <>
        <Targets ids={['home.days', 'home.frequency']} />
        <GuidedTour />
      </>,
    );
    act(() => useTourStore.getState().startIfNew('home'));
    await flush();
    expect(screen.getByText('1 de 2')).toBeTruthy();
    expect(screen.queryByText('Instale o app')).toBeNull();
  });

  it('install step: "Agora não" postpones the guide; not shown after "Não mostrar mais"', async () => {
    jest.useFakeTimers();
    const realUserAgent = navigator.userAgent;
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    });
    try {
      useTourStore.setState({ userId: 5, seen: [], active: null });
      const { unmount } = render(
        <>
          <Targets ids={['home.days', 'home.frequency']} />
          <GuidedTour />
        </>,
      );
      act(() => useTourStore.getState().startIfNew('home'));
      await flush();
      fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
      await flush();
      fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
      await flush();
      fireEvent.click(screen.getByRole('button', { name: 'Agora não' }));
      expect(JSON.parse(localStorage.getItem('installGuidePrefs') ?? '{}').snoozedAt).toEqual(expect.any(Number));
      expect(useTourStore.getState().active).toBeNull();
      unmount();

      localStorage.setItem('installGuidePrefs', JSON.stringify({ snoozedAt: null, never: true }));
      useTourStore.setState({ userId: 5, seen: [], active: null });
      render(
        <>
          <Targets ids={['home.days', 'home.frequency']} />
          <GuidedTour />
        </>,
      );
      act(() => useTourStore.getState().startIfNew('home'));
      await flush();
      expect(screen.getByText('1 de 2')).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, 'userAgent', { configurable: true, value: realUserAgent });
      localStorage.removeItem('installGuidePrefs');
    }
  });
});
