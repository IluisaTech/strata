import { Slot, SlotOption, SlotProvider, SlotSection } from '@iluisa/strata/kit';

const PLANS = ['personal', 'team', 'business'];

/** A choice between two prerendered layouts, and plans in a published order. */
export default function ChoiceAndOrder() {
  return (
    <SlotProvider value={{ v: 1, slots: { 'home.layout': 'b', 'pricing.plans': ['team', 'personal', 'business'] }, assign: {} }}>
      <div className="page-content-read space-y-4">
        <Slot id="home.layout" kind="choice">
          <SlotOption name="a"><p className="text-body text-ink">Layout A: the platform story.</p></SlotOption>
          <SlotOption name="b"><p className="text-body text-ink">Layout B: three ways in.</p></SlotOption>
        </Slot>
        <Slot id="pricing.plans" kind="order" as="ol" className="list-decimal pl-5 text-body text-ink" sections={['personal', 'team', 'business']}>
          {PLANS.map((plan) => <SlotSection key={plan} as="li" name={plan}>{plan.charAt(0).toUpperCase() + plan.slice(1)}</SlotSection>)}
        </Slot>
      </div>
    </SlotProvider>
  );
}
