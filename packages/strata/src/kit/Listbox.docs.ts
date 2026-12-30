import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Listbox / SearchSelect',
  components: ['Listbox', 'SearchSelect', 'MultiSearchSelect'],
  summary: 'The pickers beside `Select`. `Listbox` is the same button and list as `Select`, fed an `options` array, for options that are more than their labels (an icon, a hint, a group) or a quiet picker inside a sentence. `SearchSelect` chooses one entity out of many by typing; `MultiSearchSelect` chooses several, shown as removable chips.',
  variants: [
    { name: 'Listbox option.hint / disabled', use: 'Muted secondary text to the right of a label; an option kept visible but not choosable.' },
    { name: 'Listbox option.group', use: 'Consecutive options under one header, drawn as a named group.' },
    { name: 'Listbox compact', use: 'An inline picker in a toolbar, such as a branch picker.' },
    { name: 'Listbox triggerLabel', use: 'A trigger that shows something other than the selected option\'s label.' },
    { name: 'SearchSelect onSearch', use: 'Server-side search: the caller debounces and replaces `options`; otherwise options filter on label, value and sublabel.' },
    { name: 'SearchSelect allowCustom', use: 'A power-user escape: "Use “typed text”" takes the query verbatim as the value.' },
    { name: 'PickerOption.sublabel', use: 'A second line, usually the id, so the raw value stays visible beside the name.' },
    { name: 'PickerOption.chosenLabel', use: 'Shorter text for the closed control once chosen ("Madrid (GMT+1)"), so a narrow form column shows the choice whole; the list row keeps its label and sublabel.' },
  ],
  states: ['closed', 'open', 'highlighted option', 'selected option (check, or tint)', 'disabled option', 'no options / no matches', 'loading (spinner, "Searching…")', 'disabled control'],
  do: [
    'Prefer `Select` in a form (it submits, resets and validates like a `<select>`); use `Listbox` when an option is more than its label.',
    'Use `SearchSelect` for any entity reference (a member, a secret, a cluster), fed from its list or search API.',
    'Put the control in a `Field`: the trigger takes the field\'s label and help, as an input does. Pass `ariaLabel` only when there is no visible label (a toolbar picker), and never beside a `Field` label.',
  ],
  dont: [
    'Ask people to paste a raw id where a `SearchSelect` could list the options.',
    'Use `Listbox` as section navigation.',
    'Use `allowCustom` where a typo would point at the wrong thing silently.',
  ],
  a11y: [
    'Both triggers are named by their label followed by the value they show ("Region us-east-1"), through `aria-labelledby`, so the name begins with the words on screen. The label is the enclosing `Field`\'s, or `ariaLabel` (kept for assistive technology), or `ariaLabelledBy`.',
    '`Listbox` is the select-only combobox: the trigger is `role="combobox"` with `aria-expanded`, `aria-controls` and `aria-activedescendant`, and focus stays on it. Enter, Space, Up or Down open it with the selected option active; Up and Down move over enabled options, Home and End jump, PageUp and PageDown move a page, typing jumps to the next option starting with those letters, Enter or Space selects, Tab selects and moves on, and Escape closes and keeps focus on the trigger. Options are `role="option"` with `aria-selected`.',
    '`SearchSelect`: the search field is a `role="combobox"` with `aria-activedescendant`; Up and Down move, Enter picks (or uses the typed text with `allowCustom`), and Escape closes and returns focus to the trigger. Picking also returns focus to the trigger.',
    '`SearchSelect` with a value has a clear button beside the trigger (not inside it), named "Clear <label>", that returns focus to the trigger; Delete or Backspace on the trigger clears too. Typing says how many rows match in a polite status.',
    '`MultiSearchSelect` chips are a list named by the label; each has a 24 by 24 remove button named "Remove <label>". After a removal focus moves to the next chip, else the previous one, else the picker. The picker\'s name says what is chosen ("Reviewers 2 chosen: Lee Wong, Ana Ruiz. Add a reviewer…"), and each add or removal is said in a polite status.',
  ],
};
