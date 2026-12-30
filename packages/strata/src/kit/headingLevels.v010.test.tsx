// @vitest-environment jsdom
/**
 * Every 0.1.0 export keeps its rendering (CHANGELOG 0.2.0), heading level
 * included. These are the levels 0.1.0 drew for each titled export with no
 * `Section` or numeric `HeadingLevel` around it, and for a `Panel` under the
 * named frames 0.1.0 already had. The 0.2.0 nesting (inside a `Section` or
 * under a number) is pinned in `HeadingLevel.number.test.tsx`.
 */
import type { ComponentType } from 'react';
import { describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import {
  GaugeChart, HeadingLevel, Modal, PageHeading, Panel, ReadoutSplit, ResourceCard, RunHeader, SectionCard,
  SectionTitle, Sheet, SidePanel, DetailSection,
} from './index';

const props = { title: 'T', children: 'x', open: true, onClose() {}, label: 'L', state: 'running', readout: 'r' };

const heading = () => [...document.body.querySelectorAll('h1,h2,h3,h4,h5,h6')]
  .map((h) => h.tagName.toLowerCase());

const V010: [string, ComponentType<never>, string][] = [
  ['PageHeading', PageHeading as ComponentType<never>, 'h1'],
  ['SectionTitle', SectionTitle as ComponentType<never>, 'h2'],
  ['DetailSection', DetailSection as ComponentType<never>, 'h2'],
  ['SectionCard', SectionCard as ComponentType<never>, 'h2'],
  ['ResourceCard', ResourceCard as ComponentType<never>, 'h2'],
  ['Modal', Modal as ComponentType<never>, 'h2'],
  ['SidePanel', SidePanel as ComponentType<never>, 'h2'],
  ['Sheet', Sheet as ComponentType<never>, 'h2'],
  ['RunHeader', RunHeader as ComponentType<never>, 'h2'],
  ['Panel', Panel as ComponentType<never>, 'h3'],
  ['ReadoutSplit', ReadoutSplit as ComponentType<never>, 'h3'],
  ['GaugeChart', GaugeChart as ComponentType<never>, 'h3'],
];

describe('0.1.0 exports keep their 0.1.0 heading level', () => {
  for (const [name, C, level] of V010) {
    it(`${name} titles at ${level}`, () => {
      const Any = C as ComponentType<typeof props>;
      render(<Any {...props} />);
      expect(heading()).toEqual([level]);
      cleanup();
    });
  }

  it('a Panel is h3 under every named frame 0.1.0 had', () => {
    for (const value of ['h1', 'h2', 'section'] as const) {
      render(<HeadingLevel value={value}><Panel title="P">p</Panel></HeadingLevel>);
      expect(heading(), `HeadingLevel value="${value}"`).toEqual(['h3']);
      cleanup();
    }
  });

  it('a Panel beside a SectionTitle sits under it, not beside it', () => {
    render(<><SectionTitle title="Replicas" /><Panel title="Readout">r</Panel></>);
    expect(heading()).toEqual(['h2', 'h3']);
    cleanup();
  });
});
