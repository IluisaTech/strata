/**
 * The chosen feature's card, docked under the map's search: the app's own
 * content (`renderSelected`) in the kit's frame, or the kit's default (the
 * name, the layer, the values and Follow). Close and Escape put it away; a
 * keyboard choice takes focus into it (the shell moves focus to `cardRef`).
 */
import type { KeyboardEvent, ReactNode, Ref } from 'react';
import { Button } from '../Button';
import type { GeoMapCardActions, GeoMapChosen } from './GeoMap';

export interface MapCardProps {
  /** The feature, once its row is loaded; `null` while a pick is still on its way. */
  chosen: GeoMapChosen | null;
  /** The name to show while it is on its way. */
  name: string;
  renderSelected?: (feature: GeoMapChosen, actions: GeoMapCardActions) => ReactNode;
  actions: GeoMapCardActions;
  cardRef: Ref<HTMLElement>;
  /** More for the card (a recorded track's position at the time shown): after the kit card's values, or after the app's own content. */
  extra?: ReactNode;
}

export function MapCard({ chosen, name, renderSelected, actions, cardRef, extra = null }: MapCardProps) {
  return (
    <section
      ref={cardRef}
      data-geomap-part="card"
      aria-label={`${name}: details`}
      tabIndex={-1}
      onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); actions.close(); } }}
    >
      <button type="button" data-geomap-part="card-close" aria-label={`Close ${name} details`} title="Close" onClick={actions.close}>
        <svg aria-hidden="true" focusable="false" width="14" height="14" viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
      </button>
      {!chosen ? <p data-geomap-card="finding">{`Finding ${name}…`}</p>
        // A recorded track's estimate (`extra`) follows the app's own content too: it is the time bar's answer.
        : renderSelected ? <><div data-geomap-card="custom">{renderSelected(chosen, actions)}</div>{extra}</>
          : (
            <>
              <p data-geomap-card="title">{chosen.name}</p>
              <p data-geomap-card="layer">{chosen.layerLabel}</p>
              {chosen.facts.length > 0 && <ul data-geomap-card="facts">{chosen.facts.map((f, i) => <li key={i}>{f}</li>)}</ul>}
              {extra}
              {actions.follow && (
                <div data-geomap-card="actions">
                  <Button size="sm" variant="secondary" aria-pressed={actions.isFollowing} onClick={actions.follow}>{actions.isFollowing ? 'Stop following' : 'Follow'}</Button>
                </div>
              )}
            </>
          )}
    </section>
  );
}
