const { generateIndex } = require('./generateIndex');
const { resolveBaseUrl } = require('./resolveBaseUrl');
const { normalizePath } = require('./resolveDocument');
const { buildNotFoundMarkdown } = require('./specialMarkdown');

const MARKDOWN_TYPE = 'text/markdown; charset=utf-8';

const RESERVED_MD_PATHS = new Set([
  '/llms.md',
  '/agents.md',
  '/pricing.md',
  '/index.md',
]);

const wantsMarkdown = (req) => {
  const accept = req.get('accept') || '';
  if (!accept.includes('text/markdown')) {
    return false;
  }
  if (!accept.includes('text/html')) {
    return true;
  }
  if (!req.accepts) {
    return false;
  }
  return req.accepts(['markdown', 'html']) === 'markdown';
};

const createMarkdownPagesMiddleware = (serveDocumentMarkdown) => ({
  middleware(req, res, next) {
    if (req.method !== 'GET') {
      return next();
    }
    const requestPath = req.path || '';
    if (!requestPath.endsWith('.md')) {
      return next();
    }
    if (RESERVED_MD_PATHS.has(requestPath)) {
      return next();
    }
    const pathname = normalizePath(requestPath.slice(0, -3));
    return serveDocumentMarkdown(req, res, pathname);
  },
});

const createMarkdownNegotiationMiddleware = (self) => ({
  async middleware(req, res, next) {
    if (!wantsMarkdown(req)) {
      return next();
    }

    res.set('Vary', 'Accept');

    const originalSend = res.send;
    res.send = function (body) {
      if (res.statusCode === 404) {
        res.type(MARKDOWN_TYPE);
        const baseUrl = resolveBaseUrl(self.apos, req);
        return originalSend.call(this, buildNotFoundMarkdown(baseUrl));
      }
      return originalSend.call(this, body);
    };

    if (req.method === 'GET' && (req.path === '/' || req.path === '')) {
      try {
        const baseUrl = resolveBaseUrl(self.apos, req);
        const markdown = await generateIndex(self, req, baseUrl);
        return res.type(MARKDOWN_TYPE).send(markdown);
      } catch (error) {
        self.apos.util.error('Markdown content negotiation error:', error);
      }
    }

    return next();
  },
});

module.exports = {
  MARKDOWN_TYPE,
  createMarkdownNegotiationMiddleware,
  createMarkdownPagesMiddleware,
};
