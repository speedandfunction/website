const { documentToMarkdown } = require('./documentToMarkdown');
const { generateFull } = require('./generateFull');
const { generateIndex } = require('./generateIndex');
const {
  homeDocumentToMarkdown,
  isHomeDocument,
} = require('./homeMarkdown');
const {
  relativePathFromDoc,
  removeMarkdownFile,
  writeMarkdownFile,
} = require('./markdownFilesystem');
const { pieceManagers } = require('./pieceManagers');
const { resolveBaseUrl } = require('./resolveBaseUrl');
const { buildPricingMarkdown } = require('./specialMarkdown');
const { writeStaticPageMarkdownFiles } = require('./staticPages');

const INDEX_FILES = [
  { relativePath: 'llms.txt', contentType: 'text/plain' },
  { relativePath: 'llms.md', contentType: 'markdown' },
  { relativePath: 'agents.md', contentType: 'markdown' },
];

const isPublicDoc = (doc) => {
  if (!doc) {
    return false;
  }
  if (!doc.visibility) {
    return true;
  }
  return doc.visibility === 'public';
};

const shouldGenerateDoc = (apos, doc) => {
  if (!doc || !doc.type) {
    return false;
  }
  if (doc.type === 'blog' || doc.type === 'case-studies') {
    return true;
  }
  const manager = apos.doc.getManager(doc.type);
  if (!manager) {
    return false;
  }
  return apos.instanceOf(manager, '@apostrophecms/page-type');
};

const getPublishedReq = (apos) =>
  apos.task.getReq({
    mode: 'published',
  });

const loadPublishedDoc = (apos, doc) => {
  if (!doc || !doc.type) {
    return Promise.resolve(null);
  }
  const req = getPublishedReq(apos);
  const manager = apos.doc.getManager(doc.type);
  if (!manager) {
    return Promise.resolve(null);
  }
  if (apos.page.isPage(doc)) {
    return apos.page.find(req, { aposDocId: doc.aposDocId }).toObject();
  }
  return manager.find(req, { aposDocId: doc.aposDocId }).toObject();
};

const writeDocMarkdown = async (apos, doc, baseUrl) => {
  if (!shouldGenerateDoc(apos, doc) || !isPublicDoc(doc)) {
    return null;
  }
  const relativePath = relativePathFromDoc(doc);
  if (!relativePath) {
    return null;
  }
  let markdown = documentToMarkdown(doc);
  if (isHomeDocument(doc)) {
    markdown = homeDocumentToMarkdown(doc, baseUrl || '');
  }
  await writeMarkdownFile(apos, relativePath, markdown);
  return relativePath;
};

const removeDocMarkdown = async (apos, doc) => {
  if (!shouldGenerateDoc(apos, doc)) {
    return null;
  }
  const relativePath = relativePathFromDoc(doc);
  await removeMarkdownFile(apos, relativePath);
  return relativePath;
};

const writeIndexFiles = async (self, req) => {
  const baseUrl = resolveBaseUrl(self.apos, req);
  const indexMarkdown = await generateIndex(self, req, baseUrl);
  const fullMarkdown = await generateFull(self, req, baseUrl);
  await Promise.all([
    ...INDEX_FILES.map((file) =>
      writeMarkdownFile(self.apos, file.relativePath, indexMarkdown),
    ),
    writeMarkdownFile(self.apos, 'llms-full.txt', fullMarkdown),
    writeMarkdownFile(self.apos, 'pricing.md', buildPricingMarkdown(baseUrl)),
    writeStaticPageMarkdownFiles(self.apos, baseUrl, writeMarkdownFile),
  ]);
};

const regenerateDocFromPublish = async (self, published) => {
  if (!shouldGenerateDoc(self.apos, published)) {
    return;
  }
  const doc = await loadPublishedDoc(self.apos, published);
  if (!doc) {
    return;
  }
  const req = getPublishedReq(self.apos);
  const baseUrl = resolveBaseUrl(self.apos, req);
  await writeDocMarkdown(self.apos, doc, baseUrl);
  await writeIndexFiles(self, req);
};

const removeDocAndRefreshIndex = async (self, doc) => {
  if (!shouldGenerateDoc(self.apos, doc)) {
    return;
  }
  await removeDocMarkdown(self.apos, doc);
  const req = getPublishedReq(self.apos);
  await writeIndexFiles(self, req);
};

const regenerateAllMarkdown = async (self) => {
  const req = getPublishedReq(self.apos);
  const baseUrl = resolveBaseUrl(self.apos, req);
  const pages = await self.apos.page.find(req, {}).toArray();
  const pageWrites = pages
    .filter(isPublicDoc)
    .map((page) => writeDocMarkdown(self.apos, page, baseUrl));

  const pieceWrites = [];
  pieceManagers(self.apos).forEach((manager) => {
    pieceWrites.push(
      manager
        .find(req, {})
        .toArray()
        .then((pieces) =>
          Promise.all(
            pieces
              .filter((piece) => {
                // eslint-disable-next-line no-underscore-dangle
                return isPublicDoc(piece) && piece._url;
              })
              .map((piece) => writeDocMarkdown(self.apos, piece, baseUrl)),
          ),
        ),
    );
  });

  await Promise.all([...pageWrites, ...pieceWrites]);
  await writeIndexFiles(self, req);
};

module.exports = {
  regenerateAllMarkdown,
  regenerateDocFromPublish,
  removeDocAndRefreshIndex,
  shouldGenerateDoc,
  writeDocMarkdown,
  writeIndexFiles,
};
