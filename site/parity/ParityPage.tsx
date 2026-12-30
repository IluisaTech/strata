import { useState, type ReactNode } from 'react';
import { Copy, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Button, DataTable, LinkButton, List, Menu, MenuItem, MenuSeparator, Popover, Section, SegmentedControl,
  StatusTag, Surface, type Column, type ListItem, type MenuEntry,
} from '@iluisa/strata/kit';
import { STAGE } from '../src/site/stage';
import {
  BUTTON_SIZES, BUTTON_TONES, BUTTON_VARIANTS, COLUMN_ALIGN, COLUMN_PHONE, EXPLAIN, KIT_STATES, LIST_CHANGES, LIST_CHECKS,
  LIST_PRESETS, PARITY, POPOVER_ALIGN, POPOVER_HASPOPUP, POPOVER_PHONE, POPOVER_SIDE, SECTION_AS, SECTION_WEIGHTS,
  SORT_DIRS, SURFACE_AS, SURFACE_DENSITIES, SURFACE_FRAMES, TABLE_DENSITY, TABLE_HEADER, TABLE_HEIGHT, TABLE_ROW_TARGET, TABLE_RULES,
  TABLE_VALIGN, TONES,
} from './axes';

/**
 * The parity matrix routes (`#/parity/<slug>`): each value of each axis in `axes.ts`, one `[data-preview]` per
 * group, so `verify:pixels` reads them at rest and forces every state on them. Layout is inline styles only: these
 * files sit outside `src/`, so the site's Tailwind never scans them and the public build's CSS is unchanged.
 */

const noop = () => {};
const ROW = { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' } as const;
const COL = { display: 'grid', gap: 16 } as const;
const icon = <Plus aria-hidden className="h-4 w-4" />;
const ERR = new Error('The service did not answer');

function Cell({ title, children, column }: { title: string; children: ReactNode; column?: boolean }) {
  return (
    <Section title={title} weight="group">
      <div className={STAGE} data-preview style={column ? COL : ROW}>{children}</div>
    </Section>
  );
}

type Size = (typeof BUTTON_SIZES)[number];
type Variant = (typeof BUTTON_VARIANTS)[number];

/** One Button per size; the icon sizes carry an aria-label, as the type requires. */
function ButtonAt({ variant, size, ...rest }: { variant: Variant; size: Size } & Record<string, unknown>) {
  const props = rest as object;
  return size === 'icon' || size === 'icon-sm'
    ? <Button variant={variant} size={size} aria-label={`${variant} ${size}`} icon={icon} onClick={noop} {...props} />
    : <Button variant={variant} size={size} icon={rest.withIcon ? icon : undefined} onClick={noop} {...props}>{`${variant} ${size}`}</Button>;
}

function ButtonRoute() {
  return (
    <>
      {BUTTON_VARIANTS.map((v) => (
        <Cell key={v} title={`variant ${v}`}>
          {BUTTON_SIZES.map((s) => <ButtonAt key={s} variant={v} size={s} />)}
          <Button variant={v} icon={icon} onClick={noop}>With icon</Button>
          <Button variant={v} icon={icon} inlineLabel onClick={noop}>Inline label</Button>
          <Button variant={v} pressed onClick={noop}>Pressed</Button>
          <Button variant={v} pressed={false} onClick={noop}>Not pressed</Button>
          <Button variant={v} busy onClick={noop}>Busy</Button>
          <Button variant={v} disabled onClick={noop}>Disabled</Button>
          <Button variant={v} disabledReason="Needs an approval" onClick={noop}>With a reason</Button>
          <Button variant={v} size="sm" busy onClick={noop}>Busy sm</Button>
          <Button variant={v} size="sm" disabled onClick={noop}>Disabled sm</Button>
        </Cell>
      ))}
      {(['secondary', 'ghost', 'primary'] as const).map((v) => (
        <Cell key={v} title={`tones on ${v}`}>
          {BUTTON_TONES.map((t) => <Button key={t} variant={v} tone={t} onClick={noop}>{t}</Button>)}
          {BUTTON_TONES.map((t) => <Button key={`${t}-p`} variant={v} tone={t} pressed onClick={noop}>{`${t} pressed`}</Button>)}
        </Cell>
      ))}
      <Cell title="disabled reasons">
        <Button disabledReason="Needs an approval" reasonShown onClick={noop}>Reason shown</Button>
        <Button disabledReason="Needs an approval" reasonDescribed onClick={noop}>Reason described</Button>
        <Button disabledReason="Needs an approval" reasonOnScreen onClick={noop}>Reason on screen</Button>
        <Button variant="primary" disabledReason="Needs an approval" reasonOnScreen onClick={noop}>Primary, on screen</Button>
      </Cell>
      <Cell title="reveal">
        <Button reveal variant="ghost" size="icon-sm" aria-label="Reveal sm" icon={<MoreHorizontal aria-hidden className="h-4 w-4" />} onClick={noop} />
        <Button reveal variant="ghost" size="icon" aria-label="Reveal" icon={<MoreHorizontal aria-hidden className="h-4 w-4" />} onClick={noop} />
        <Button reveal={false} variant="ghost" size="icon" aria-label="Not revealed" icon={<MoreHorizontal aria-hidden className="h-4 w-4" />} onClick={noop} />
      </Cell>
      <Cell title="link buttons">
        {BUTTON_VARIANTS.map((v) => <LinkButton key={v} href="/settings" variant={v}>{v}</LinkButton>)}
        {BUTTON_VARIANTS.map((v) => <LinkButton key={`${v}-sm`} href="/settings" variant={v} size="sm" icon={icon} inlineLabel>{`${v} sm`}</LinkButton>)}
        {BUTTON_VARIANTS.map((v) => <LinkButton key={`${v}-i`} href="/settings" variant={v} size="icon" aria-label={`${v} icon`} icon={icon} />)}
        {BUTTON_VARIANTS.map((v) => <LinkButton key={`${v}-is`} href="/settings" variant={v} size="icon-sm" aria-label={`${v} icon-sm`} icon={icon} />)}
      </Cell>
    </>
  );
}

function Segments({ value, count, disabled }: { value: string; count?: boolean; disabled?: boolean }) {
  const [v, setV] = useState(value);
  return (
    <SegmentedControl
      label={`View ${value}`}
      value={v}
      onChange={setV}
      segments={[
        { value: 'all', label: 'All', count: count ? 12 : undefined },
        { value: 'open', label: 'Open', count: count ? 3 : undefined },
        { value: 'closed', label: 'Closed', count: count ? '9+' : undefined, disabled, disabledReason: disabled ? 'Nothing is closed yet' : undefined },
      ]}
    />
  );
}

function SegmentedRoute() {
  return (
    <>
      <Cell title="selected first middle last" column>
        <Segments value="all" />
        <Segments value="open" />
        <Segments value="closed" />
      </Cell>
      <Cell title="counts and a disabled segment" column>
        <Segments value="all" count />
        <Segments value="open" count disabled />
        <SegmentedControl label="Two" value="a" onChange={noop} segments={[{ value: 'a', label: 'Edit' }, { value: 'b', label: 'Preview' }]} />
      </Cell>
    </>
  );
}

const ITEMS: MenuEntry[] = [
  { label: 'Rename', onSelect: noop, icon: <Pencil aria-hidden className="h-4 w-4" />, shortcut: 'R' },
  { label: 'Duplicate', onSelect: noop, icon: <Copy aria-hidden className="h-4 w-4" /> },
  { label: 'Move', onSelect: noop, disabled: true, reason: 'Nothing to move it to' },
  'separator',
  { label: 'Delete', onSelect: noop, tone: 'danger', icon: <Trash2 aria-hidden className="h-4 w-4" /> },
];

function MenuRoute() {
  return (
    <>
      <Cell title="menu triggers">
        {BUTTON_VARIANTS.map((v) => <Menu key={v} label={`Menu ${v}`} variant={v} items={ITEMS} />)}
      </Cell>
      <Cell title="menu sizes, placement and disabled">
        {BUTTON_SIZES.map((s) => (s === 'icon' || s === 'icon-sm'
          ? <Menu key={s} size={s} variant="ghost" aria-label={`More ${s}`} icon={<MoreHorizontal aria-hidden className="h-4 w-4" />} items={ITEMS} />
          : <Menu key={s} size={s} label={`Menu ${s}`} items={ITEMS} />))}
        {POPOVER_ALIGN.map((a) => POPOVER_SIDE.map((sd) => <Menu key={`${a}-${sd}`} label={`${a} ${sd}`} align={a} side={sd} items={ITEMS} />))}
        <Menu label="Disabled menu" disabled items={ITEMS} />
        <Menu label="Enabled menu" disabled={false} items={ITEMS} />
      </Cell>
      <Cell title="menu as children">
        <Menu label="Children">
          <MenuItem onSelect={noop} shortcut="E" icon={<Pencil aria-hidden className="h-4 w-4" />}>Edit</MenuItem>
          <MenuItem onSelect={noop} disabled reason="Read only">Archive</MenuItem>
          <MenuItem onSelect={noop} disabled={false}>Share</MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={noop} tone="danger">Delete</MenuItem>
        </Menu>
        <Menu trigger="context" aria-label="Context actions" items={ITEMS}>
          <Surface frame="sunken">Right-click here</Surface>
        </Menu>
      </Cell>
      <Cell title="popover triggers">
        {BUTTON_VARIANTS.map((v) => (
          <Popover key={v} label={`Popover ${v}`} variant={v} chevron>{() => <p>A {v} popover.</p>}</Popover>
        ))}
        {BUTTON_TONES.map((t) => <Popover key={t} label={t} tone={t}>{() => <p>Tone {t}.</p>}</Popover>)}
        <Popover label="No chevron" chevron={false}>{() => <p>No chevron.</p>}</Popover>
        <Popover label="Disabled" disabled>{() => <p>Never shown.</p>}</Popover>
        <Popover label="Enabled" disabled={false}>{() => <p>Shown.</p>}</Popover>
      </Cell>
      <Cell title="popover sizes and placement">
        {BUTTON_SIZES.map((s) => (
          <Popover key={s} size={s} label={s === 'icon' || s === 'icon-sm' ? undefined : `Size ${s}`} aria-label={`Size ${s}`} icon={icon}>{() => <p>Size {s}.</p>}</Popover>
        ))}
        {POPOVER_ALIGN.map((a) => POPOVER_SIDE.map((sd) => (
          <Popover key={`${a}-${sd}`} label={`${a} ${sd}`} align={a} side={sd}>{() => <p>{a} {sd}</p>}</Popover>
        )))}
        {POPOVER_HASPOPUP.map((h) => <Popover key={h} label={`haspopup ${h}`} haspopup={h}>{() => <p>{h}</p>}</Popover>)}
      </Cell>
      <Cell title="popover block and phone" column>
        <Popover label="Block" block>{() => <p>Block trigger.</p>}</Popover>
        <Popover label="Not block" block={false}>{() => <p>Inline trigger.</p>}</Popover>
        {POPOVER_PHONE.map((p) => <Popover key={p} label={`Phone ${p}`} phone={p} sheetTitle="Options">{() => <p>Phone {p}.</p>}</Popover>)}
      </Cell>
    </>
  );
}

function SurfaceRoute() {
  return (
    <>
      {SURFACE_FRAMES.map((f) => (
        <Cell key={f} title={`frame ${f}`}>
          {SURFACE_DENSITIES.map((d) => (
            <Surface key={d} frame={f} density={d} title={`${f} ${d}`} description="One line under the title." count={3} status={<StatusTag state="ready" />} actions={<Button size="sm" onClick={noop}>Edit</Button>}>
              Body text.
            </Surface>
          ))}
          <Surface frame={f} label={`${f} untitled`}>Untitled body.</Surface>
          <Surface frame={f} flush label={`${f} flush`}>Flush body.</Surface>
          <Surface frame={f} flush={false} label={`${f} padded`}>Padded body.</Surface>
        </Cell>
      ))}
      <Cell title="targets">
        {SURFACE_DENSITIES.map((d) => (
          <Surface key={`b-${d}`} density={d} title={`Button ${d}`} onClick={noop}>Clickable.</Surface>
        ))}
        {SURFACE_DENSITIES.map((d) => (
          <Surface key={`s-${d}`} density={d} title={`Selected ${d}`} selected onClick={noop}>Selected.</Surface>
        ))}
        <Surface title="Not selected" selected={false} onClick={noop}>Not selected.</Surface>
        <Surface title="Disabled" disabled onClick={noop}>Disabled.</Surface>
        <Surface title="Enabled" disabled={false} onClick={noop}>Enabled.</Surface>
        <Surface title="Link" href="/settings">A link.</Surface>
        <Surface title="Disabled link" href="/settings" disabled>A plain box.</Surface>
        <Surface title="Selected link" href="/settings" selected>Selected link.</Surface>
      </Cell>
      <Cell title="states">
        {KIT_STATES.map((s) => (
          <Surface key={s} title={`State ${s}`} state={s} error={s === 'error' ? ERR : undefined} onRetry={noop} empty="Nothing here yet.">
            Content for {s}.
          </Surface>
        ))}
      </Cell>
      <Cell title="elements" column>
        {SURFACE_AS.map((a) => (a === 'li'
          ? <ul key={a} style={{ margin: 0, padding: 0, listStyle: 'none' }}><Surface as="li" label="As li">As li.</Surface></ul>
          : <Surface key={a} as={a} label={`As ${a}`}>As {a}.</Surface>))}
      </Cell>
    </>
  );
}

function SectionRoute() {
  return (
    <>
      {SECTION_WEIGHTS.map((w) => (
        <Cell key={w} title={`weight ${w}`} column>
          {[false, true].map((ruled) => [false, true].map((wide) => (
            <Section key={`${ruled}-${wide}`} weight={w} ruled={ruled} wide={wide} title={`${w}${ruled ? ' ruled' : ''}${wide ? ' wide' : ''}`} count={4} status={<StatusTag state="running" />} actions={<Button size="sm" onClick={noop}>Add</Button>}>
              <p>Body.</p>
            </Section>
          )))}
          {EXPLAIN.map((e) => (
            <Section key={e} weight={w} explain={e} title={`${w} explain ${e}`} description="What this section holds, in one line.">
              <p>Body.</p>
            </Section>
          ))}
        </Cell>
      ))}
      <Cell title="states" column>
        {KIT_STATES.map((s) => (
          <Section key={s} title={`State ${s}`} state={s} error={s === 'error' ? ERR : undefined} onRetry={noop} empty="Nothing here yet.">
            <p>Content for {s}.</p>
          </Section>
        ))}
      </Cell>
      <Cell title="heading levels" column>
        {SECTION_AS.map((a) => <Section key={a} as={a} title={`As ${a}`}><p>Body.</p></Section>)}
      </Cell>
    </>
  );
}

function items(preset: (typeof LIST_PRESETS)[number] | undefined, grouped: boolean): ListItem[] {
  const base: ListItem[] = [
    { id: 'a', title: 'payments-api', meta: 'prod · 3 replicas', href: '/apps/payments' },
    { id: 'b', title: 'invoices', meta: 'staging', onSelect: noop },
    { id: 'c', title: 'ledger', meta: 'prod', action: <Button size="sm" onClick={noop}>Open</Button> },
    { id: 'd', title: 'search', meta: 'dev' },
    { id: 'e', title: 'mailer', meta: 'prod' },
  ];
  return base.map((it, i) => ({
    ...it,
    group: grouped ? (i < 2 ? 'Production' : 'Other') : undefined,
    tone: preset === 'attention' ? TONES[i % TONES.length] : undefined,
    check: preset === 'checks' ? LIST_CHECKS[i % LIST_CHECKS.length] : undefined,
    change: preset === 'diff' ? LIST_CHANGES[i % LIST_CHANGES.length] : undefined,
    actor: preset === 'feed' ? ['Ana Ruiz', 'Lee Wong', 'Sam Okafor'][i % 3] : undefined,
    at: preset === 'feed' ? `${i + 2} min ago` : undefined,
  }));
}

function ListRoute() {
  return (
    <>
      {[undefined, ...LIST_PRESETS].map((p) => (
        <Cell key={p ?? 'none'} title={`preset ${p ?? 'none'}`} column>
          {[false, true].map((dense) => <List key={String(dense)} label={`${p ?? 'plain'}${dense ? ' dense' : ''}`} preset={p} dense={dense} items={items(p, false)} />)}
        </Cell>
      ))}
      <Cell title="grouped and reorderable" column>
        <List label="Grouped" grouped items={items(undefined, true)} />
        <List label="Not grouped" grouped={false} items={items(undefined, false).slice(0, 2)} />
        <List label="Reorderable" reorderable onReorder={noop} items={items(undefined, false).slice(0, 3)} />
        <List label="Not reorderable" reorderable={false} items={items(undefined, false).slice(0, 2)} />
      </Cell>
      <Cell title="states" column>
        {KIT_STATES.map((s) => <List key={s} label={`State ${s}`} state={s} error={s === 'error' ? ERR : undefined} onRetry={noop} empty="Nothing here yet." items={s === 'empty' ? [] : items(undefined, false).slice(0, 2)} />)}
      </Cell>
    </>
  );
}

type Svc = { name: string; env: string; state: 'ready' | 'pending' | 'failed'; replicas: number; note: string };
const ROWS: Svc[] = [
  { name: 'payments-api', env: 'prod', state: 'ready', replicas: 3, note: 'Handles card payments for every region.' },
  { name: 'invoices', env: 'prod', state: 'pending', replicas: 2, note: 'Monthly runs.' },
  { name: 'ledger', env: 'staging', state: 'failed', replicas: 1, note: 'Double-entry book.' },
];
const COLUMNS: Column<Svc>[] = [
  { key: 'name', header: 'Name', render: (r) => r.name, sortable: true, phone: COLUMN_PHONE[0] },
  { key: 'state', header: 'State', render: (r) => <StatusTag state={r.state} />, phone: COLUMN_PHONE[1] },
  { key: 'env', header: 'Environment', render: (r) => r.env, muted: true, align: COLUMN_ALIGN[0], phone: COLUMN_PHONE[2] },
  { key: 'replicas', header: 'Replicas', render: (r) => r.replicas, align: COLUMN_ALIGN[1], mono: true, sortable: true, sortFirst: 'desc', width: '6rem' },
  { key: 'note', header: 'Note', render: (r) => r.note, flex: true, valign: 'top', phone: COLUMN_PHONE[4] },
  { key: 'act', header: '', render: () => <Button size="sm" variant="ghost" onClick={noop}>Open</Button>, phone: COLUMN_PHONE[3] },
];
const key = (r: Svc) => r.name;

function DataTableRoute() {
  return (
    <>
      <Cell title="plain dense and valign" column>
        {[false, true].map((dense) => TABLE_VALIGN.map((v) => (
          <DataTable key={`${dense}-${v}`} caption={`Services${dense ? ' dense' : ''} ${v}`} columns={COLUMNS} rows={ROWS} rowKey={key} dense={dense} valign={v} />
        )))}
      </Cell>
      <Cell title="clickable rows and selection" column>
        {TABLE_ROW_TARGET.map((t) => (
          <DataTable key={t} caption={`Target ${t}`} columns={COLUMNS} rows={ROWS} rowKey={key} onRowClick={noop} rowTarget={t} selectedKey="invoices" />
        ))}
        <DataTable caption="Row links" columns={COLUMNS} rows={ROWS} rowKey={key} rowHref={(r) => `/services/${r.name}`} />
        <DataTable caption="Some clickable, arrow keys" columns={COLUMNS} rows={ROWS} rowKey={key} onRowClick={noop} rowClickable={(r) => r.state !== 'failed'} arrowKeys />
        <DataTable caption="No arrow keys" columns={COLUMNS} rows={ROWS} rowKey={key} onRowClick={noop} arrowKeys={false} />
      </Cell>
      <Cell title="sorting edits and footer" column>
        {SORT_DIRS.map((d) => <DataTable key={d} caption={`Sorted ${d}`} columns={COLUMNS} rows={ROWS} rowKey={key} defaultSort={{ key: 'name', dir: d }} />)}
        <DataTable caption="Edited" columns={COLUMNS} rows={ROWS} rowKey={key} editedKeys={['ledger']} footer={{ name: 'Total', replicas: 6 }} />
        <DataTable caption="Headless" columns={COLUMNS} rows={ROWS} rowKey={key} headless />
        <DataTable caption="With head" columns={COLUMNS} rows={ROWS} rowKey={key} headless={false} />
      </Cell>
      <Cell title="frames and heights" column>
        {[true, false].map((boxed) => TABLE_HEIGHT.map((h) => (
          <DataTable key={`${boxed}-${h}`} caption={`${boxed ? 'Boxed' : 'Unboxed'} ${h}`} columns={COLUMNS} rows={ROWS} rowKey={key} boxed={boxed} height={h} />
        )))}
      </Cell>
      <Cell title="density, rules, stripes and header" column>
        {TABLE_DENSITY.map((d) => <DataTable key={d} caption={`Density ${d}`} columns={COLUMNS} rows={ROWS} rowKey={key} density={d} />)}
        {TABLE_RULES.map((r) => <DataTable key={r} caption={`Rules ${r}`} columns={COLUMNS} rows={ROWS} rowKey={key} rules={r} />)}
        {[true, false].map((st) => <DataTable key={`striped-${st}`} caption={`Striped ${st}`} columns={COLUMNS} rows={ROWS} rowKey={key} striped={st} />)}
        {TABLE_HEADER.map((h) => <DataTable key={h} caption={`Header ${h}`} columns={COLUMNS} rows={ROWS} rowKey={key} header={h} />)}
      </Cell>
      <Cell title="states" column>
        {KIT_STATES.map((s) => (
          <DataTable key={s} caption={`State ${s}`} columns={COLUMNS} rows={s === 'empty' ? [] : ROWS} rowKey={key} state={s} error={s === 'error' ? ERR : undefined} onRetry={noop} empty="No services yet." staleNote={s === 'stale' ? 'Showing the last answer from 2 min ago.' : undefined} placeholderRows={3} />
        ))}
        {[true, false].map((l) => <DataTable key={`loading-${l}`} caption={`Loading ${l}`} columns={COLUMNS} rows={ROWS} rowKey={key} loading={l} placeholderRows={2} />)}
      </Cell>
    </>
  );
}

const ROUTES: Record<string, () => JSX.Element> = {
  button: ButtonRoute,
  'segmented-control': SegmentedRoute,
  menu: MenuRoute,
  surface: SurfaceRoute,
  section: SectionRoute,
  list: ListRoute,
  'data-table': DataTableRoute,
};

/** `#/parity` lists the routes; `#/parity/<slug>` draws one. */
export default function ParityPage({ slug }: { slug?: string }) {
  if (!slug) {
    return (
      <div data-parity-page="index">
        <ul>{PARITY.map((r) => <li key={r.slug}><a href={`#/parity/${r.slug}`} data-parity-slug={r.slug}>{r.title}</a></li>)}</ul>
      </div>
    );
  }
  const Route = ROUTES[slug];
  const meta = PARITY.find((r) => r.slug === slug);
  return (
    <article data-parity-page={slug}>
      <h1>{meta ? `${meta.title} parity` : 'No such parity route'}</h1>
      {Route ? <Route /> : <p data-parity-missing>{slug}</p>}
    </article>
  );
}
