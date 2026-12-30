import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The agent files (llms.txt, llms-full.txt, the cards, TASTE.md, CHANGELOG.md)
 * are UTF-8 with em dashes, arrows and ×. Served without a charset, a browser
 * guesses Latin-1 and shows "â€”". Both the dev and the preview server send
 * them as `text/plain; charset=utf-8`, so they read the same opened in a tab.
 */
const TEXT = /\.(md|txt)$/;
const CONTENT_TYPE = 'text/plain; charset=utf-8';

const utf8Text: Connect.NextHandleFunction = (req, res, next) => {
  // Only a file fetched as itself: a module request (`/@fs/…/TASTE.md?raw`) is JavaScript.
  const url = req.url ?? '';
  if (url.includes('?') || url.startsWith('/@') || !TEXT.test(url)) return next();
  const setHeader = res.setHeader.bind(res);
  res.setHeader = (name, value) => setHeader(name, String(name).toLowerCase() === 'content-type' ? CONTENT_TYPE : value);
  const writeHead = res.writeHead.bind(res) as (...args: unknown[]) => typeof res;
  res.writeHead = ((code: number, ...rest: unknown[]) => {
    const headers = rest.find((h): h is Record<string, unknown> => !!h && typeof h === 'object' && !Array.isArray(h));
    if (headers) for (const k of Object.keys(headers)) if (k.toLowerCase() === 'content-type') headers[k] = CONTENT_TYPE;
    return writeHead(code, ...rest);
  }) as typeof res.writeHead;
  res.setHeader('Content-Type', CONTENT_TYPE);
  next();
};

const textCharset = (): Plugin => ({
  name: 'strata-text-charset',
  configureServer: (server) => { server.middlewares.use(utf8Text); },
  configurePreviewServer: (server) => { server.middlewares.use(utf8Text); },
});

export default defineConfig({
  // Relative addresses: the site serves from any folder (routes are in the hash).
  base: './',
  plugins: [react(), textCharset()],
  server: { port: 5181, strictPort: true },
});
