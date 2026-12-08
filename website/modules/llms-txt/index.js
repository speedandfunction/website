const { documentToMarkdown } = require('./lib/documentToMarkdown');
const { generateFull } = require('./lib/generateFull');
const { generateIndex } = require('./lib/generateIndex');
const {
  homeDocumentToMarkdown,
  isHomeDocument,
} = require('./lib/homeMarkdown');
const {
  readMarkdownFile,
  relativePathFromPathname,
  writeMarkdownFile,
} = require('./lib/markdownFilesystem');
const {
  MARKDOWN_TYPE,
  createMarkdownNegotiationMiddleware,
  createMarkdownPagesMiddleware,
} = require('./lib/markdownMiddleware');
const { createPublishHandlers } = require('./lib/publishHandlers');
const { resolveBaseUrl } = require('./lib/resolveBaseUrl');
const { resolveDocument } = require('./lib/resolveDocument');
const {
  buildNotFoundMarkdown,
  buildPricingMarkdown,
} = require('./lib/specialMarkdown');
const {
  STATIC_PAGES,
  loadStaticPageMarkdown,
  relativePathForPage,
} = require('./lib/staticPages');

const serveGeneratedMarkdown = async (self, req, res, options) => {
  const { contentType, generator, errorLabel } = options;
  try {
    const baseUrl = resolveBaseUrl(self.apos, req);
    const markdown = await generator(self, req, baseUrl);
    res.set('Vary', 'Accept');
    return res.type(contentType).send(markdown);
  } catch (error) {
    self.apos.util.error(errorLabel, error);
    return res
      .status(500)
      .type('text/plain')
      .send('Error generating markdown content');
  }
};

const serveIndexMarkdown = (self, req, res, contentType) =>
  serveGeneratedMarkdown(self, req, res, {
    contentType,
    generator: generateIndex,
    errorLabel: 'Failed to generate markdown content',
  });

const serveFullMarkdown = (self, req, res) =>
  serveGeneratedMarkdown(self, req, res, {
    contentType: 'text/plain',
    generator: generateFull,
    errorLabel: 'Failed to generate llms-full.txt',
  });

const findStaticPage = (pathname) => {
  let normalized = pathname || '';
  if (normalized.endsWith('/') && normalized.length > 1) {
    normalized = normalized.slice(0, -1);
  }
  return STATIC_PAGES.find((page) => page.pathname === normalized) || null;
};

const markdownForDocument = (doc, baseUrl) => {
  if (isHomeDocument(doc)) {
    return homeDocumentToMarkdown(doc, baseUrl);
  }
  return documentToMarkdown(doc);
};

const serveDocumentMarkdown = async (self, req, res, pathname) => {
  const baseUrl = resolveBaseUrl(self.apos, req);
  const relativePath = relativePathFromPathname(pathname);
  try {
    if (relativePath) {
      try {
        const cached = await readMarkdownFile(self.apos, relativePath);
        res.set('Vary', 'Accept');
        return res.type(MARKDOWN_TYPE).send(cached);
      } catch (readError) {
        if (!readError || readError.code !== 'ENOENT') {
          throw readError;
        }
      }
    }

    const staticPage = findStaticPage(pathname);
    if (staticPage) {
      const markdown = await loadStaticPageMarkdown(staticPage, baseUrl);
      await writeMarkdownFile(
        self.apos,
        relativePathForPage(staticPage),
        markdown,
      );
      res.set('Vary', 'Accept');
      return res.type(MARKDOWN_TYPE).send(markdown);
    }

    const doc = await resolveDocument(self.apos, req, pathname);
    if (!doc) {
      res.status(404);
      return res.type(MARKDOWN_TYPE).send(buildNotFoundMarkdown(baseUrl));
    }
    const markdown = markdownForDocument(doc, baseUrl);
    if (relativePath) {
      await writeMarkdownFile(self.apos, relativePath, markdown);
    }
    res.set('Vary', 'Accept');
    return res.type(MARKDOWN_TYPE).send(markdown);
  } catch (error) {
    self.apos.util.error('Failed to generate page markdown', error);
    return res
      .status(500)
      .type('text/plain')
      .send('Error generating markdown content');
  }
};

const serveHomeMarkdown = (self, req, res) =>
  serveDocumentMarkdown(self, req, res, '/');

module.exports = {
  handlers(self) {
    return createPublishHandlers(self);
  },

  routes(self) {
    return {
      get: {
        '/llms.txt': (req, res) =>
          serveIndexMarkdown(self, req, res, 'text/plain'),
        '/llms-full.txt': (req, res) => serveFullMarkdown(self, req, res),
        '/llms.md': (req, res) =>
          serveIndexMarkdown(self, req, res, MARKDOWN_TYPE),
        '/agents.md': (req, res) =>
          serveIndexMarkdown(self, req, res, MARKDOWN_TYPE),
        '/index.md': (req, res) => serveHomeMarkdown(self, req, res),
        '/pricing.md': (req, res) => {
          res.set('Vary', 'Accept');
          const baseUrl = resolveBaseUrl(self.apos, req);
          return res.type(MARKDOWN_TYPE).send(buildPricingMarkdown(baseUrl));
        },
      },
    };
  },

  middleware(self) {
    return {
      markdownPages: createMarkdownPagesMiddleware((req, res, pathname) =>
        serveDocumentMarkdown(self, req, res, pathname),
      ),
      markdownNegotiation: createMarkdownNegotiationMiddleware(
        self,
        (req, res) => serveHomeMarkdown(self, req, res),
      ),
    };
  },
};
