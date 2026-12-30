import { Menu, Surface } from '@iluisa/strata/kit';

export default function RightClick() {
  return (
    <Menu
      trigger="context"
      aria-label="File actions"
      items={[
        { label: 'Open', onSelect: () => {} },
        { label: 'Copy path', onSelect: () => {} },
        'separator',
        { label: 'Delete', onSelect: () => {}, tone: 'danger' },
      ]}
    >
      <Surface frame="sunken" className="px-4 py-8 text-center text-sm text-ink-muted">
        Right-click here, or focus it and press Shift+F10
      </Surface>
    </Menu>
  );
}
