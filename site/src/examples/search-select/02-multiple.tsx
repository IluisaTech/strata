import { useState } from 'react';
import { Field, MultiSearchSelect, type PickerOption } from '@iluisa/strata/kit';

// People's names are proper nouns, not title-case labels.
/* eslint-disable strata/sentence-case */
const PEOPLE: PickerOption[] = [
  { value: 'u-1', label: 'Lee Wong', sublabel: 'lee@acme.dev' },
  { value: 'u-2', label: 'Ana Ruiz', sublabel: 'ana@acme.dev' },
  { value: 'u-3', label: 'Sam Patel', sublabel: 'sam@acme.dev' },
];
/* eslint-enable strata/sentence-case */

export default function Multiple() {
  const [reviewers, setReviewers] = useState<string[]>(['u-1']);
  return (
    <div className="page-content-read">
      <Field label="Reviewers">
        <MultiSearchSelect
          values={reviewers}
          onChange={setReviewers}
          options={PEOPLE}
          placeholder="Add a reviewer…"
          ariaLabel="Reviewers"
        />
      </Field>
    </div>
  );
}
