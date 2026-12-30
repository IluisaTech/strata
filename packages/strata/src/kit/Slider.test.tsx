// @vitest-environment jsdom
/**
 * The kit's configurator pieces. A slider is operable from the keyboard, named
 * and valued for assistive technology, and never alone — its number is always
 * editable beside it.
 */
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { Slider, SliderField, snapValue, sliderKey } from './Slider';
import { OptionCards } from './OptionCards';
import { ConfigSummary, SummaryPart } from './ConfigSummary';

afterEach(cleanup);

describe('snapValue / sliderKey', () => {
  it('snaps to the nearest allowed step, or a whole number in range', () => {
    expect(snapValue(5, 1, 64, [1, 2, 4, 8, 16])).toBe(4);
    expect(snapValue(13, 1, 64, [1, 2, 4, 8, 16])).toBe(16);
    expect(snapValue(70, 1, 64)).toBe(64);
    expect(snapValue(Number.NaN, 1, 64)).toBe(1);
  });

  it('moves one step per arrow, a tenth per page, and to the ends on Home and End', () => {
    const steps = [1, 2, 4, 8, 16, 24];
    expect(sliderKey('ArrowRight', 4, 1, 24, steps)).toBe(8);
    expect(sliderKey('ArrowDown', 4, 1, 24, steps)).toBe(2);
    expect(sliderKey('ArrowLeft', 1, 1, 24, steps)).toBe(1);
    expect(sliderKey('End', 4, 1, 24, steps)).toBe(24);
    expect(sliderKey('Home', 4, 1, 24, steps)).toBe(1);
    expect(sliderKey('PageUp', 10, 0, 100)).toBe(20);
    expect(sliderKey('ArrowUp', 100, 0, 100)).toBe(100);
    expect(sliderKey('a', 4, 1, 24, steps)).toBeNull();
  });
});

function Field({ steps }: { steps?: number[] }) {
  const [v, setV] = useState(2);
  return <SliderField label="GPUs" value={v} onChange={setV} min={1} max={16} steps={steps} unit={(n) => `${n} GPUs`} />;
}

describe('Slider', () => {
  it('is a named slider with its value in words, moved by the keyboard', async () => {
    const user = userEvent.setup();
    render(<Field steps={[1, 2, 4, 8, 16]} />);
    const slider = screen.getByRole('slider', { name: 'GPUs' });
    expect(slider.getAttribute('aria-valuemin')).toBe('1');
    expect(slider.getAttribute('aria-valuemax')).toBe('16');
    expect(slider.getAttribute('aria-valuenow')).toBe('2');
    expect(slider.getAttribute('aria-valuetext')).toBe('2 GPUs');
    expect(slider.tabIndex).toBe(0);
    slider.focus();
    await user.keyboard('{ArrowRight}');
    expect(slider.getAttribute('aria-valuenow')).toBe('4');
    await user.keyboard('{End}');
    expect(slider.getAttribute('aria-valuetext')).toBe('16 GPUs');
    expect(screen.getByRole('textbox', { name: 'GPUs' })).toHaveProperty('value', '16');
  });

  it('pairs the slider with an editable number and steppers', async () => {
    const user = userEvent.setup();
    render(<Field steps={[1, 2, 4, 8, 16]} />);
    const input = screen.getByRole('textbox', { name: 'GPUs' });
    await user.clear(input); await user.type(input, '7{Enter}');
    // Snapped to the nearest allowed step on commit.
    expect(screen.getByRole('slider', { name: 'GPUs' }).getAttribute('aria-valuenow')).toBe('8');
    await user.click(screen.getByRole('button', { name: 'More: GPUs' }));
    expect(input).toHaveProperty('value', '16');
    await user.click(screen.getByRole('button', { name: 'Fewer: GPUs' }));
    expect(input).toHaveProperty('value', '8');
  });

  it('does not move when disabled', async () => {
    const user = userEvent.setup();
    let got = 3;
    render(<Slider label="Nodes" value={3} min={1} max={8} onChange={(n) => { got = n; }} disabled />);
    const slider = screen.getByRole('slider', { name: 'Nodes' });
    expect(slider.getAttribute('aria-disabled')).toBe('true');
    slider.focus();
    await user.keyboard('{ArrowRight}');
    expect(got).toBe(3);
  });
});

describe('OptionCards', () => {
  it('is a radio group with arrow-key movement and a disabled reason', async () => {
    const user = userEvent.setup();
    function Cards() {
      const [v, setV] = useState('h100');
      return (
        <OptionCards label="GPU type" value={v} onChange={setV} options={[
          { value: 'h100', title: 'H100', detail: '80 GB', facts: ['6 of 16 free'] },
          { value: 'a100', title: 'A100', detail: '40 GB', facts: ['None free of 8'] },
          { value: 'l4', title: 'L4', disabled: true, disabledReason: 'Not in this region' },
        ]} />
      );
    }
    render(<Cards />);
    expect(screen.getByRole('radiogroup', { name: 'GPU type' })).toBeTruthy();
    const h100 = screen.getByRole('radio', { name: /^H100/ });
    expect(h100.getAttribute('aria-checked')).toBe('true');
    h100.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: /^A100/ }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Not in this region')).toBeTruthy();
  });
});

describe('ConfigSummary', () => {
  it('announces its sentence and opens a part as a control', async () => {
    const user = userEvent.setup();
    let opened = false;
    render(
      <ConfigSummary label="Plan" headline={<>Runs on <SummaryPart onClick={() => { opened = true; }} label="Change the GPUs">1× H100</SummaryPart></>}
        status={{ tone: 'success', text: 'Can start now.' }} aside="Pricing appears once your administrator sets GPU rates." />,
    );
    const region = screen.getByRole('region', { name: 'Plan' });
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(screen.getByText('Can start now.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Change the GPUs' }));
    expect(opened).toBe(true);
  });
});
