import { Menu, MenuItem, MenuSeparator } from '@iluisa/strata/kit';

// A pick closes the menu and returns focus to the trigger.
export default function AutoRefreshMenu() {
  return (
    <Menu label="Auto-refresh">
      <MenuItem onSelect={() => {}}>Every 30 seconds</MenuItem>
      <MenuItem onSelect={() => {}}>Every 5 minutes</MenuItem>
      <MenuSeparator />
      <MenuItem onSelect={() => {}}>Off</MenuItem>
    </Menu>
  );
}
