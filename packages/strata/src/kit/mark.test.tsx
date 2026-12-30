// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Mark } from './Mark';
import { REST, darkPath, lookingAround, sizeFor, turnIsDone } from './markGeometry';

afterEach(() => { vi.unstubAllGlobals(); });

describe('Mark', () => {
  it('draws the small drawing up to 24 px by itself', () => {
    expect([16, 24, 28, 64, 65].map(sizeFor)).toEqual(['small', 'small', 'mid', 'mid', 'large']);
    const { container } = render(<Mark size={20} />);
    expect(container.querySelector('svg')?.getAttribute('data-mark-drawing')).toBe('small');
  });

  it('matches the drawing files at rest', () => {
    expect(darkPath('mid', REST).startsWith('M84.65 84.65A49 49 0 0 0 15.35 15.35A41 49 -45 0 1 84.65 84.65Z')).toBe(true);
  });

  it('has no eyes: the light is the only shape drawn', () => {
    const { container } = render(<Mark size={32} />);
    expect(container.querySelectorAll('path')).toHaveLength(3);
    expect(container.innerHTML).not.toContain(' 1 1 ');
  });

  it('has no dark edge outside the light on light grounds', () => {
    const { container } = render(<Mark size={32} />);
    const [light, body] = [...container.querySelectorAll('.iluisa-mark-light path')];
    expect([light.getAttribute('fill'), body.getAttribute('fill')]).toEqual(['#b9b9c2', '#141416']);
    expect(light.getAttribute('d')).toContain('A38 49 -45');
    expect(body.getAttribute('d')).toContain('A41 49 -45');
    expect(container.innerHTML).not.toContain('A46 49 -45');
  });

  it('carries a light and a dark drawing and follows the theme unless told', () => {
    const { container } = render(<><Mark /><Mark tone="dark" /><Mark tone="light" /></>);
    const [auto, dark, light] = Array.from(container.querySelectorAll('svg'));
    expect(auto.getAttribute('class')).toContain('iluisa-mark-auto');
    expect(dark.getAttribute('class')).toContain('iluisa-mark-on-dark');
    expect(light.getAttribute('class')).not.toContain('iluisa-mark');
  });

  it('stays still when less motion is asked for', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const frame = vi.fn(() => 1);
    vi.stubGlobal('requestAnimationFrame', frame);
    render(<Mark busy />);
    expect(frame).not.toHaveBeenCalled();
  });

  it('comes to rest at the end of each turn', () => {
    expect(lookingAround(3000)).toEqual({ lth: 405 });
    expect(lookingAround(700).lth).not.toBe(REST.lth);
  });

  it('finishes the turn it is in before resting', () => {
    let step: (now: number) => void = () => {};
    const frame = vi.fn((f: (now: number) => void) => { step = f; return 1; });
    vi.stubGlobal('requestAnimationFrame', frame);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const { rerender, container } = render(<Mark busy />);
    const light = () => container.querySelector('.iluisa-mark-light path')!.getAttribute('d');
    const resting = light();
    act(() => step(0));
    act(() => step(600));
    rerender(<Mark />);
    act(() => step(700));
    expect(light()).not.toBe(resting);
    act(() => step(1600));
    expect(light()).toBe(resting);
    expect([1300, 1350].map(turnIsDone)).toEqual([false, true]);
  });
});
