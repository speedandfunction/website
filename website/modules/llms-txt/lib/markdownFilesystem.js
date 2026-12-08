/* eslint-disable security/detect-non-literal-fs-filename --
 * Paths are constrained under apos.rootDir/data/llms via path.join.
 */
const fs = require('fs/promises');
const path = require('path');

const { normalizeLineTerminators } = require('./cleanText');

/*
 * Keep generated Markdown out of public/ so Express static does not create
 * directory redirect loops with CMS routes like /blog and /cases.
 */
const getMarkdownRoot = (apos) => path.join(apos.rootDir, 'data', 'llms');

const pathnameFromDoc = (doc) => {
  if (!doc) {
    return '';
  }
  // eslint-disable-next-line no-underscore-dangle
  const source = doc._url || doc.slug || '';
  if (!source) {
    return '';
  }
  if (source.startsWith('/')) {
    return source;
  }
  try {
    return new URL(source).pathname || '';
  } catch (error) {
    if (error) {
      return '';
    }
    return '';
  }
};

const relativePathFromPathname = (pathname) => {
  if (!pathname || pathname === '/') {
    return 'index.md';
  }
  let normalized = pathname;
  if (normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }
  if (!normalized.startsWith('/')) {
    normalized = `/${normalized}`;
  }
  if (normalized === '/') {
    return 'index.md';
  }
  return `${normalized.slice(1)}.md`;
};

const relativePathFromDoc = (doc) => {
  if (!doc) {
    return null;
  }
  if (doc.slug === '/' || doc.level === 0) {
    return 'index.md';
  }
  return relativePathFromPathname(pathnameFromDoc(doc));
};

const absolutePath = (apos, relativePath) =>
  path.join(getMarkdownRoot(apos), relativePath);

const writeMarkdownFile = async (apos, relativePath, content) => {
  const fullPath = absolutePath(apos, relativePath);
  const normalized = normalizeLineTerminators(content)
    .replace(/\n{3,}/gu, '\n\n')
    .trimEnd()
    .concat('\n');
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, normalized, 'utf8');
  return fullPath;
};

const removeMarkdownFile = async (apos, relativePath) => {
  if (!relativePath) {
    return;
  }
  const fullPath = absolutePath(apos, relativePath);
  try {
    await fs.unlink(fullPath);
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return;
    }
    throw error;
  }
};

const readMarkdownFile = (apos, relativePath) => {
  const fullPath = absolutePath(apos, relativePath);
  return fs.readFile(fullPath, 'utf8');
};

module.exports = {
  absolutePath,
  getMarkdownRoot,
  pathnameFromDoc,
  readMarkdownFile,
  relativePathFromDoc,
  relativePathFromPathname,
  removeMarkdownFile,
  writeMarkdownFile,
};
