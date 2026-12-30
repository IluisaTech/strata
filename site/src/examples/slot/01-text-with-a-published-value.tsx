import { Slot, SlotProvider } from '@iluisa/strata/kit';

/** The same heading with no published value (the code default) and with one, as the gateway's bootstrap block supplies it. */
export default function TextWithAPublishedValue() {
  return (
    <div className="page-content-read space-y-4">
      <div>
        <p className="text-small text-ink-muted">No published value</p>
        <Slot id="hero.title" as="h3" className="text-title text-ink">Ship it today</Slot>
      </div>
      <SlotProvider value={{ v: 1, slots: { 'hero.title': 'Deploy in a minute' }, assign: { 'hero-copy': 'b' } }}>
        <div>
          <p className="text-small text-ink-muted">Variant B published</p>
          <Slot id="hero.title" as="h3" className="text-title text-ink">Ship it today</Slot>
        </div>
      </SlotProvider>
    </div>
  );
}
