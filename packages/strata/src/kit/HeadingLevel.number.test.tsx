// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { HeadingLevel, PageHeading } from './Surfaces';
import { Section } from './Section';
import { Panel } from './Panel';
import { PageShell } from './Layout';

const tags = (el: HTMLElement) => [...el.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => `${h.tagName.toLowerCase()}:${h.textContent}`);

describe('HeadingLevel value={n}: an embedded example keeps under the page outline', () => {
  it('starts PageHeading at h<n>, Section one deeper, a Panel one below the frame or its Section', () => {
    const { container } = render(
      <HeadingLevel value={4}>
        <PageHeading as="h2" title="Buckets" />
        <Section title="Usage"><Section title="Inner">x</Section></Section>
        <Panel title="gpu-node-3">y</Panel>
        <Section title="Nodes"><Panel title="gpu-node-4">z</Panel></Section>
      </HeadingLevel>,
    );
    expect(tags(container)).toEqual(['h4:Buckets', 'h5:Usage', 'h6:Inner', 'h5:gpu-node-3', 'h5:Nodes', 'h6:gpu-node-4']);
  });

  it("gives a PageShell's hidden title the frame's level", () => {
    const { container } = render(
      <HeadingLevel value={3}>
        <PageShell srTitle="payments / src / main.go"><Section title="Files">f</Section></PageShell>
        <PageShell fallbackTitle="Loading">x</PageShell>
      </HeadingLevel>,
    );
    expect(tags(container)).toEqual(['h3:payments / src / main.go', 'h4:Files', 'h3:Loading']);
  });

  it('starts afresh inside sections the frame sits in', () => {
    const { container } = render(
      <Section title="Examples">
        <Section title="States">
          <HeadingLevel value={3}><Section title="Members"><Section title="Inner">x</Section></Section></HeadingLevel>
        </Section>
      </Section>,
    );
    expect(tags(container)).toEqual(['h2:Examples', 'h3:States', 'h4:Members', 'h5:Inner']);
  });

  it('leaves the named frames and no frame as they were', () => {
    const { container } = render(
      <>
        <PageHeading title="Page" />
        <Section title="S">z</Section>
        <Panel title="P">p</Panel>
        <Section title="Outer"><Section title="Inner"><Panel title="Deep">d</Panel></Section></Section>
        <HeadingLevel value="section"><PageHeading title="Composed" /><Section title="Under">u</Section></HeadingLevel>
      </>,
    );
    // With no numeric frame a Panel is h3 on the page (its 0.1.0 level: it sits in a
    // page section) and takes a Section's level inside Sections: h4 two Sections in.
    expect(tags(container)).toEqual(['h1:Page', 'h2:S', 'h3:P', 'h2:Outer', 'h3:Inner', 'h4:Deep', 'h2:Composed', 'h3:Under']);
  });
});
