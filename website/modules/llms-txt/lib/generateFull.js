const { cleanText, normalizeLineTerminators } = require('./cleanText');
const { documentToMarkdown } = require('./documentToMarkdown');
const {
  homeDocumentToMarkdown,
  isHomeDocument,
} = require('./homeMarkdown');
const { pieceManagers } = require('./pieceManagers');
const { loadAllStaticPageMarkdown } = require('./staticPages');

const MAX_PIECES_PER_TYPE = 100;

const isPublicDoc = (doc) => {
  if (!doc) {
    return false;
  }
  if (!doc.visibility) {
    return true;
  }
  return doc.visibility === 'public';
};

const shouldIncludeDoc = (apos, doc) => {
  if (!isPublicDoc(doc)) {
    return false;
  }
  if (doc.type === 'blog' || doc.type === 'case-studies') {
    // eslint-disable-next-line no-underscore-dangle
    return Boolean(doc._url);
  }
  const manager = apos.doc.getManager(doc.type);
  if (!manager) {
    return false;
  }
  if (!apos.instanceOf(manager, '@apostrophecms/page-type')) {
    return false;
  }
  return true;
};

const sortByTitle = (left, right) =>
  cleanText(left.title).localeCompare(cleanText(right.title));

const collectFullDocuments = async (apos, req) => {
  const pages = await apos.page
    .find(req, {})
    .sort({ level: 1, rank: 1 })
    .toArray();
  const pageDocs = pages.filter((page) => shouldIncludeDoc(apos, page));

  const pieceGroups = await Promise.all(
    pieceManagers(apos).map(async (manager) => {
      const pieces = await manager
        .find(req, {})
        .limit(MAX_PIECES_PER_TYPE)
        .toArray();
      return pieces
        .filter((piece) => shouldIncludeDoc(apos, piece))
        .sort(sortByTitle);
    }),
  );

  return [...pageDocs, ...pieceGroups.flat()];
};

const generateFull = async (self, req, baseUrl) => {
  const globalDoc = await self.apos.doc
    .find(req, { type: '@apostrophecms/global' })
    .toObject();
  const name = cleanText(globalDoc?.seoSiteName) || 'Speed & Function';
  const description =
    cleanText(globalDoc?.seoSiteDescription) ||
    'Custom software engineering, dedicated engineering teams, and CMS transformation.';

  const docs = await collectFullDocuments(self.apos, req);
  const docSections = docs
    .map((doc) => {
      if (isHomeDocument(doc)) {
        return homeDocumentToMarkdown(doc, baseUrl).trim();
      }
      return documentToMarkdown(doc).trim();
    })
    .filter(Boolean);
  const staticSections = await loadAllStaticPageMarkdown(baseUrl);
  const sections = [...docSections, ...staticSections];

  const lines = [
    `# ${name} — Full site content`,
    '',
    `> ${description}`,
    '',
    `This file concatenates Markdown versions of public pages, blog posts, and case studies. For a curated index with links, see ${baseUrl}/llms.txt.`,
    '',
  ];

  if (sections.length) {
    lines.push(sections.join('\n\n---\n\n'), '');
  }

  return normalizeLineTerminators(lines.join('\n'));
};

module.exports = {
  generateFull,
};
