/**
 * @jest-environment jsdom
 */
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { copyText } from '../src/utils/clipboard';

afterEach(() => {
  Object.defineProperty(window.navigator, 'clipboard', { value: undefined, configurable: true });
});

describe('copyText', () => {
  it('uses the Clipboard API when it works', async () => {
    const writeText = jest.fn(async () => {});
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });
    await expect(copyText('https://fit.app/')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('https://fit.app/');
  });

  it('falls back to execCommand when the Clipboard API is blocked (in-app browsers)', async () => {
    const writeText = jest.fn(async () => {
      throw new Error('NotAllowedError');
    });
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });
    let copiedValue = '';
    (document as any).execCommand = jest.fn(() => {
      copiedValue = (document.activeElement as HTMLTextAreaElement | null)?.value ?? (document.querySelector('textarea') as HTMLTextAreaElement).value;
      return true;
    });
    await expect(copyText('https://fit.app/convite/ABC234')).resolves.toBe(true);
    expect(copiedValue).toBe('https://fit.app/convite/ABC234');
    // The helper textarea doesn't stay in the page.
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('says so when nothing worked (the guide then shows the link to copy by hand)', async () => {
    (document as any).execCommand = jest.fn(() => false);
    await expect(copyText('x')).resolves.toBe(false);
  });
});
