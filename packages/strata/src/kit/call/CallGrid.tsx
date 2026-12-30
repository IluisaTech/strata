/**
 * `CallGrid`: the tiles of a call on the stage.
 *
 *  - **Grid** (default): equal 16:9 tiles. The columns are measured, not
 *    fixed: every column count is tried against the stage's size and the
 *    largest tile wins, so six tiles fill a wide stage 3 × 2 and a narrow
 *    one 2 × 3 instead of leaving a band empty. Spotlighted tiles, then the
 *    pinned one, then the speaker take the first slots. Past a page (9 by
 *    default) the last slot is a "+N" tile that turns the page, with a pager
 *    under the grid.
 *  - **Gallery**: the same grid, up to 49 tiles a page (7 × 7).
 *  - **A screen share, or the speaker layout**: one main tile with the others
 *    in a strip under it ("+N" past the strip's room). Your own share is
 *    drawn small with a line saying so, so the screen does not show itself
 *    in a tunnel.
 *  - **Alone**: your tile beside `waiting` (a "Waiting for others" card with
 *    Copy link).
 *  - **Reconnecting**: the tiles dim under "Reconnecting…".
 */
import { useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Avatar } from '../Avatar';
import { Button } from '../Button';
import { VideoTile } from './VideoTile';
import type { MenuEntry } from '../Menu';
import { useElementSize } from './parts';
import { MAX_GALLERY, gridFit, tileOrder, type CallParticipant } from './model';

export interface CallGridProps {
  /** Everyone in the call, cameras only; pass a share as `screen`. */
  participants: CallParticipant[];
  /** The region's name ("Huddle in #infra"). */
  label: string;
  /** A screen share: the main tile, with everyone else in the strip. */
  screen?: CallParticipant | null;
  /** `grid` (default, 9 a page), `gallery` (up to 49 a page) or `speaker` (the spotlighted, pinned or speaking person large, the rest in the strip). */
  layout?: 'grid' | 'gallery' | 'speaker';
  /** Spotlighted for everyone by the host, in order: first in the grid, the main tile in the speaker layout, each tagged "Spotlight". */
  spotlightIds?: string[];
  /** The pinned participant's id: first in the grid, the main tile in the speaker layout. */
  pinnedId?: string | null;
  /** Shows a pin button on each tile. Called with the id, or null to unpin. */
  onPin?: (id: string | null) => void;
  /** Whoever speaks now: the first slot after the pinned one. */
  speakerId?: string | null;
  /** Tiles per page in the grid: 2 to 49. Default 9, or 49 in the gallery. */
  pageSize?: number;
  /** Tiles in the strip before "+N". Default 6. */
  stripSize?: number;
  /** Drawn beside your tile while you are alone ("Waiting for others", Copy link). */
  waiting?: ReactNode;
  /** Dims the tiles under "Reconnecting…" (audio goes on where it can). */
  reconnecting?: boolean;
  /** On your own share's tile: the stop control. */
  onStopShare?: () => void;
  /** Each tile's own menu (Pin, Spotlight for everyone, Mute). With it, Pin moves into the menu: one control per tile. */
  tileMenu?: (p: CallParticipant) => MenuEntry[] | undefined;
  className?: string;
}

/** The stage's tiles. See the module comment. */
export function CallGrid({
  participants, label, screen, layout = 'grid', spotlightIds = [], pinnedId, onPin, speakerId, pageSize, stripSize = 6, waiting, reconnecting = false, onStopShare, tileMenu, className = '',
}: CallGridProps) {
  const ordered = tileOrder(participants, pinnedId, speakerId, spotlightIds);
  const perPage = Math.min(MAX_GALLERY, Math.max(2, pageSize ?? (layout === 'gallery' ? MAX_GALLERY : 9)));
  const pinOf = onPin ? (id: string) => (on: boolean) => onPin(on ? id : null) : undefined;
  // A tile's controls: its menu when the app gives one (Pin is in it), else the pin button.
  const pin: TileTools = (p) => {
    const menu = tileMenu?.(p);
    return menu && menu.length ? { menu } : { onPin: pinOf?.(p.id) };
  };
  const main = screen ?? (layout === 'speaker' ? ordered[0] : null);

  let body: ReactNode;
  if (main) {
    const rest = screen ? ordered : ordered.slice(1);
    body = <SpotlightLayout main={main} rest={rest} stripSize={stripSize} pin={pin} pinnedId={pinnedId} spotlightIds={spotlightIds} onStopShare={onStopShare} />;
  } else if (ordered.length === 1 && waiting) {
    body = (
      <div className="strata-call-grid__cells" style={{ ['--strata-call-cols' as string]: 2, ['--strata-call-rows' as string]: 1 }}>
        <VideoTile participant={ordered[0]} />
        <div className="strata-call-grid__waiting">{waiting}</div>
      </div>
    );
  } else {
    body = <PagedGrid items={ordered} pageSize={perPage} pin={pin} pinnedId={pinnedId} spotlightIds={spotlightIds} />;
  }

  return (
    <section className={`strata-call-grid ${className}`.trim()} aria-label={label} data-layout={layout} data-reconnecting={reconnecting || undefined} aria-busy={reconnecting || undefined}>
      {body}
      {reconnecting && <div className="strata-call-grid__veil" role="status">Reconnecting…</div>}
    </section>
  );
}

type TileTools = (p: CallParticipant) => { menu?: MenuEntry[]; onPin?: (on: boolean) => void };
type PinOf = TileTools;

function PagedGrid({ items, pageSize, pin, pinnedId, spotlightIds }: { items: CallParticipant[]; pageSize: number; pin: PinOf; pinnedId?: string | null; spotlightIds: string[] }) {
  const [box, size] = useElementSize<HTMLDivElement>();
  // Every page but the last keeps its final slot for "+N".
  const per = pageSize - 1;
  const pages = items.length <= pageSize ? 1 : Math.ceil((items.length - 1) / per);
  const [page, setPage] = useState(0);
  useEffect(() => { if (page > pages - 1) setPage(pages - 1); }, [page, pages]);
  const at = Math.min(page, pages - 1);
  const last = at === pages - 1;
  const shown = pages === 1 ? items : items.slice(at * per, last ? undefined : at * per + per);
  const more = last ? 0 : items.length - (at * per + per);
  const cells = shown.length + (more ? 1 : 0);
  const { cols, rows } = gridFit(cells, size.width, size.height);
  return (
    <>
      <div ref={box} className="strata-call-grid__cells" data-cols={cols} style={{ ['--strata-call-cols' as string]: cols, ['--strata-call-rows' as string]: rows }}>
        {shown.map((p) => <VideoTile key={p.id} participant={p} pinned={p.id === pinnedId} spotlight={spotlightIds.includes(p.id)} {...pin(p)} />)}
        {more > 0 && <MoreTile hidden={items.slice(at * per + per)} count={more} onClick={() => setPage(at + 1)} />}
      </div>
      {pages > 1 && (
        <div className="strata-call-grid__pager">
          <Button variant="ghost" size="icon-sm" aria-label="Previous page of people" disabled={at === 0} onClick={() => setPage(at - 1)} icon={<ChevronLeft aria-hidden className="h-4 w-4" />} />
          <span className="strata-call-grid__page" aria-live="polite">{`${at + 1} of ${pages}`}</span>
          <Button variant="ghost" size="icon-sm" aria-label="Next page of people" disabled={last} onClick={() => setPage(at + 1)} icon={<ChevronRight aria-hidden className="h-4 w-4" />} />
        </div>
      )}
    </>
  );
}

/** The "+N" tile: the next faces, and a count. A button: it shows them. */
function MoreTile({ hidden, count, onClick, size = 'grid' }: { hidden: CallParticipant[]; count: number; onClick?: () => void; size?: 'grid' | 'strip' }) {
  const names = hidden.slice(0, 3);
  return (
    <button type="button" className="strata-call-more" data-size={size} onClick={onClick} aria-label={`${count} more ${count === 1 ? 'person' : 'people'}`}>
      <span className="strata-call-more__faces" aria-hidden>
        {names.map((p) => <Avatar key={p.id} person={{ id: p.id, name: p.name, image: p.image }} size={size === 'strip' ? 'lg' : 'xl'} />)}
      </span>
      <span className="strata-call-more__count" aria-hidden>{`+${count}`}</span>
    </button>
  );
}

function SpotlightLayout({ main, rest, stripSize, pin, pinnedId, spotlightIds, onStopShare }: {
  main: CallParticipant; rest: CallParticipant[]; stripSize: number; pin: PinOf; pinnedId?: string | null; spotlightIds: string[]; onStopShare?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const room = Math.max(1, stripSize);
  const shown = open || rest.length <= room ? rest : rest.slice(0, room - 1);
  const more = rest.length - shown.length;
  const ownShare = !!main.isScreen && !!main.isLocal;
  return (
    <div className="strata-call-grid__spot">
      <div className="strata-call-grid__main" data-own-share={ownShare || undefined}>
        {ownShare ? (
          <div className="strata-call-grid__own">
            <VideoTile participant={main} size="strip" />
            <p className="strata-call-grid__own-text">You're sharing your screen. Everyone in the call sees it.</p>
            {onStopShare && <Button variant="secondary" size="sm" onClick={onStopShare}>Stop sharing</Button>}
          </div>
        ) : (
          <VideoTile participant={main} size="stage" pinned={!main.isScreen && main.id === pinnedId} spotlight={spotlightIds.includes(main.id)} {...(main.isScreen ? {} : pin(main))} />
        )}
      </div>
      {rest.length > 0 && (
        <div className="strata-call-grid__strip" role="list" aria-label="Everyone else">
          {shown.map((p) => (
            <div key={p.id} role="listitem" className="strata-call-grid__slot">
              <VideoTile participant={p} size="strip" pinned={p.id === pinnedId} spotlight={spotlightIds.includes(p.id)} {...pin(p)} />
            </div>
          ))}
          {more > 0 && (
            <div role="listitem" className="strata-call-grid__slot">
              <MoreTile hidden={rest.slice(shown.length)} count={more} size="strip" onClick={() => setOpen(true)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
