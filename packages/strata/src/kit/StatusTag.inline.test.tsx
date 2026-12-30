// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { StatusTag } from './StatusTag';

describe('StatusTag inline: reads as part of the sentence', () => {
  it('lowercases the state word, keeps a given label', () => {
    const { container } = render(<p>is <StatusTag state="running" inline midSentence /> and <StatusTag state="failed" inline midSentence label="Failed twice" /></p>);
    const tags = container.querySelectorAll('[data-inline-tag]');
    expect(tags[0].textContent).toBe('running');
    expect(tags[1].textContent).toBe('Failed twice');
  });
  it('keeps the capital when the inline tag starts its phrase', () => {
    const { container } = render(<StatusTag state="running" inline />);
    expect(container.textContent).toBe('Running');
  });
  it('leaves the default tag capitalised', () => {
    const { container } = render(<StatusTag state="running" />);
    expect(container.textContent).toContain('Running');
  });
});
