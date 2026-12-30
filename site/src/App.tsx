import { lazy, Suspense } from 'react';
import { entryFor } from './registry';
import { ComponentPage } from './site/ComponentPage';
import { Overview } from './site/Overview';
import { FoundationPage } from './foundations/Foundations';
import { FoldedPage } from './pages/FoldedPage';
import { AgentsPage } from './pages/AgentsPage';
import { GetStartedPage } from './pages/GetStartedPage';
import { DocPage } from './pages/DocPage';
import { NotFound } from './pages/NotFound';
import { Shell } from './site/Shell';
import { useRoute } from './site/router';

/**
 * The parity matrix (`site/parity/`, `#/parity/<slug>`): only in a build made with `VITE_STRATA_PARITY=1`
 * (`scripts/build-against.mjs`, for `verify:pixels`). In the public build the condition is false at build time
 * and the chunk is never emitted.
 */
/** The full-screen demos (`#/demo/notes`, `#/demo/chat`, `#/demo/call`, `#/demo/diagrams`): a page of their own, without the site's sidebar and header. */
const NotesDemo = lazy(() => import('./pages/NotesDemo'));
const DiagramsDemo = lazy(() => import('./pages/DiagramsDemo'));
const ChatDemo = lazy(() => import('./pages/ChatDemo'));
const CallDemo = lazy(() => import('./pages/CallDemo'));

const ParityPage = import.meta.env.VITE_STRATA_PARITY === '1' ? lazy(() => import('../parity/ParityPage')) : null;

export function App() {
  const route = useRoute();
  if (route.kind === 'demo') {
    return <Suspense fallback={null}>{route.name === 'diagrams' ? <DiagramsDemo key={route.start ?? 'flowchart'} start={route.start} /> : route.name === 'chat' ? <ChatDemo /> : route.name === 'call' ? <CallDemo key={route.state ?? 'bar'} state={route.state} /> : <NotesDemo />}</Suspense>;
  }
  let page;
  let missing = route.kind === 'notfound';
  if (ParityPage && route.kind === 'notfound' && /^parity(\/|$)/.test(route.path)) {
    missing = false;
    page = <Suspense fallback={null}><ParityPage slug={route.path.split('/')[1]} /></Suspense>;
  } else if (route.kind === 'component') {
    const entry = entryFor(route.slug);
    missing = !entry;
    page = entry ? <ComponentPage key={entry.slug} entry={entry} /> : <NotFound path={route.slug} />;
  } else if (route.kind === 'foundation') {
    page = <FoundationPage page={route.page} />;
  } else if (route.kind === 'folded') {
    page = <FoldedPage name={route.name} />;
  } else if (route.kind === 'start') {
    page = <GetStartedPage step={route.step} />;
  } else if (route.kind === 'agents') {
    page = <AgentsPage />;
  } else if (route.kind === 'doc') {
    page = <DocPage key={route.doc} doc={route.doc} anchor={route.anchor} />;
  } else if (route.kind === 'notfound') {
    page = <NotFound path={route.path} />;
  } else {
    page = <Overview />;
  }
  return <Shell route={route} missing={missing}>{page}</Shell>;
}
