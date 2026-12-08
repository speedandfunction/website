const { cleanText, normalizeLineTerminators } = require('./cleanText');
const { pieceManagers } = require('./pieceManagers');
const { collectStaticPageLines } = require('./staticPages');
const { toMarkdownUrl } = require('./toMarkdownUrl');

const MAX_PIECES_PER_TYPE = 100;

const formatEntry = (doc, baseUrl) => {
  // eslint-disable-next-line no-underscore-dangle
  const sourceUrl = doc._url || doc.slug;
  const url = toMarkdownUrl(sourceUrl, baseUrl);
  const title = cleanText(doc.title);
  const description = cleanText(doc.seoDescription);
  let line = `- [${title}](${url})`;
  if (description) {
    line += `: ${description}`;
  }
  return line;
};

const collectPages = async (apos, req, baseUrl) => {
  const pages = await apos.page
    .find(req, {})
    .sort({ level: 1, rank: 1 })
    .toArray();
  return pages
    .filter((page) => {
      if (!page.visibility) {
        return true;
      }
      return page.visibility === 'public';
    })
    .map((page) => formatEntry(page, baseUrl));
};

const pieceHeading = (manager) =>
  cleanText(manager.options.pluralLabel) ||
  cleanText(manager.options.label) ||
  'Content';

const collectPieceType = async (apos, req, manager, baseUrl) => {
  const pieces = await manager
    .find(req, {})
    .limit(MAX_PIECES_PER_TYPE)
    .toArray();
  const lines = pieces
    .filter((doc) => {
      // eslint-disable-next-line no-underscore-dangle
      return Boolean(doc._url);
    })
    .sort((left, right) =>
      cleanText(left.title).localeCompare(cleanText(right.title)),
    )
    .map((doc) => formatEntry(doc, baseUrl));
  if (!lines.length) {
    return [];
  }
  return [`## ${pieceHeading(manager)}`, '', ...lines, ''];
};

const collectPieces = async (apos, req, baseUrl) => {
  const groups = await Promise.all(
    pieceManagers(apos).map((manager) =>
      collectPieceType(apos, req, manager, baseUrl),
    ),
  );
  return groups.flat();
};

const buildHeader = (globalDoc) => {
  const name = cleanText(globalDoc?.seoSiteName) || 'Speed & Function';
  const description =
    cleanText(globalDoc?.seoSiteDescription) ||
    'Custom software engineering, dedicated engineering teams, and CMS transformation.';

  return [
    `# ${name}`,
    '',
    `> ${description}`,
    '',
    '## When to Use Speed & Function',
    '- Upgrading, maintaining, or scaling complex CMS architectures (ApostropheCMS, WordPress, Node.js).',
    '- Scaling engineering throughput with senior full-stack development teams and technical leadership.',
    '- Specification-first digital product engineering, UI/UX architecture, and modernization.',
    '- Cloud infrastructure (AWS), performance optimization, and containerized deployments.',
    '',
  ];
};

const generateIndex = async (self, req, baseUrl) => {
  const globalDoc = await self.apos.doc
    .find(req, { type: '@apostrophecms/global' })
    .toObject();

  if (globalDoc?.llmsCustomText?.trim()) {
    return normalizeLineTerminators(globalDoc.llmsCustomText);
  }

  const lines = [...buildHeader(globalDoc)];
  lines.push(
    '## Full content',
    '',
    `- [Complete site Markdown](${baseUrl}/llms-full.txt): All public pages, blog posts, and case studies in one file.`,
    '',
  );
  const pageLines = [
    ...(await collectPages(self.apos, req, baseUrl)),
    ...collectStaticPageLines(baseUrl),
  ];
  if (pageLines.length) {
    lines.push('## Pages', '', ...pageLines, '');
  }
  lines.push(...(await collectPieces(self.apos, req, baseUrl)));
  return normalizeLineTerminators(lines.join('\n'));
};

module.exports = {
  generateIndex,
};
