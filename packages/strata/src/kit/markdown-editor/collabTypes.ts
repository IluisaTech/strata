/**
 * The MarkdownEditor's `collab` prop, as types only: the shell and the main entry import nothing of Yjs at run
 * time (the binding is `./collab`, loaded through `import()`).
 */
import type { Doc } from 'yjs';
import type { Awareness } from 'y-protocols/awareness';

/** The relay's state as this person sees it: the chip says "Connected", "Reconnecting…" or "Offline". */
export type CollabStatus = 'connected' | 'reconnecting' | 'offline';

export interface CollabUser {
  id: string;
  name: string;
  /**
   * A kit tint (0 to 5, the Avatar's) to draw this person in. Default: the Avatar's tint for their id, so their
   * caret, their flag and their avatar agree. A raw colour is not taken: the kit's tints hold their contrast in
   * light and dark.
   */
  color?: number;
}

/** Another person in the document, as the editor reports them (`onPresence`). */
export interface CollabPeer {
  clientId: number;
  user: CollabUser;
  /** Their kit tint (0 to 5). */
  tint: number;
  /** The heading of the section their caret is in, or null (above the first heading, or no caret). */
  section: string | null;
  /** Their caret has not moved for a minute: drawn faded. */
  idle: boolean;
}

export interface MarkdownCollab {
  /** The shared document. While collaborating it is the truth; `value` only seeds it and `onChange` mirrors it. */
  doc: Doc;
  /** The XML fragment in `doc` that holds the text. Default `"markdown"`. */
  field?: string;
  /** Who is here and where their caret is (`y-protocols/awareness`). Without it, no carets and no presence. */
  awareness?: Awareness;
  /** This person: their name on their caret for the others. */
  user: CollabUser;
  /**
   * Settles after the first exchange with the relay. The editor waits for it, then seeds the document from
   * `value` only if it is still empty (once, deterministically, so two people opening an empty document at once
   * do not both write it). Absent: the document is taken as synced.
   */
  whenSynced?: Promise<unknown>;
  /** The relay's state, for the chip in the toolbar (shown, with the toolbar, when not connected). Default `"connected"`. */
  status?: CollabStatus;
  /** The others in the document changed (joined, left, moved section, went idle): for an avatar stack. */
  onPresence?: (peers: CollabPeer[]) => void;
  /**
   * "Sam is editing" under the section's heading in the outline. Default `true`. An app that shows who is here in
   * its own bar (an avatar stack from `onPresence`) turns it off, so the outline is only the document's headings.
   */
  outlinePresence?: boolean;
}

// ---- connecting to a relay (`createCollabProvider`, from `kit/markdown-core` or `loadCollab()`) -------------

/** The app's link to the relay, as the provider sees it: open, opening (or reopening), or down for now. */
export type CollabLinkState = 'open' | 'connecting' | 'offline';

/**
 * The pipe the app brings: one document's binary messages to and from the relay (a WebSocket, or one channel of a
 * shared socket). The provider writes and reads the Yjs sync protocol over it; the transport only carries bytes and
 * reports its state. It reconnects on its own schedule; the provider re-syncs each time it reports `open`.
 */
export interface CollabTransport {
  /** Sends one message (called only while `state` is `open`). */
  send(message: Uint8Array): void;
  /** Calls `listener` with each message from the relay, in order; returns the unsubscribe. */
  onMessage(listener: (message: Uint8Array) => void): () => void;
  /** The link's state now. */
  readonly state: CollabLinkState;
  /** Calls `listener` with each change of state; returns the unsubscribe. */
  onState(listener: (state: CollabLinkState) => void): () => void;
  /** Called when the provider is destroyed: the app's chance to close the link (or the channel). */
  close?(): void;
}

/** A person's side of a shared document: what the editor's `collab` takes, the status read live. */
export interface CollabSession {
  readonly doc: Doc;
  readonly awareness: Awareness;
  readonly user: CollabUser;
  readonly field: string;
  /** Settles after the first exchange with the relay. */
  readonly whenSynced: Promise<void>;
  status(): CollabStatus;
  /** Called with each change of status; returns the unsubscribe. */
  onStatus(fn: (s: CollabStatus) => void): () => void;
}

export interface CollabProviderOptions {
  transport: CollabTransport;
  user: CollabUser;
  /** The shared document (default: a new one, destroyed with the provider). */
  doc?: Doc;
  /** Who is here (default: a new one on `doc`, destroyed with the provider). */
  awareness?: Awareness;
  /** The XML fragment that holds the text. Default `"markdown"`. */
  field?: string;
}

export interface CollabProvider extends CollabSession {
  /** Runs the first exchange again (after the app restores a link it did not report dropping). */
  resync(): void;
  /** Leaves: clears this person's presence for the others, unsubscribes, and closes the transport. */
  destroy(): void;
}
