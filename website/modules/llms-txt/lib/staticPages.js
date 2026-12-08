/* eslint-disable security/detect-non-literal-fs-filename --
 * Paths are constrained to modules/llms-txt/static via STATIC_DIR.
 */
const fs = require('fs/promises');
const path = require('path');

const { toMarkdownUrl } = require('./toMarkdownUrl');

const STATIC_DIR = path.join(__dirname, '..', 'static');

const STATIC_PAGES = [
  {
    pathname: '/landings/vibe-code-checkup',
    title: 'Vibe Code Checkup',
    description:
      'Free one-hour live conversation with an S&F engineer about an ' +
      'AI-built product or internal tool.',
    file: 'vibe-code-checkup.md',
  },
  {
    pathname: '/landings/apostrophe',
    title: 'Apostrophe CMS Solutions',
    description:
      'Expert ApostropheCMS build and A2→A4 migration services from an ' +
      'official partner.',
    file: 'apostrophe.md',
  },
  {
    pathname: '/landings/wordpress',
    title: 'WordPress Development & Migration',
    description:
      'WordPress multisite, e-commerce, and migration delivery for teams ' +
      'that need to scale.',
    file: 'wordpress.md',
  },
  {
    pathname: '/landings/drupal',
    title: 'Drupal Development & Migration',
    description:
      'Enterprise Drupal for complex content, large migrations, and ' +
      'regulated environments.',
    file: 'drupal.md',
  },
];

const relativePathForPage = (page) => {
  let pathname = page.pathname || '';
  if (pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }
  if (pathname.startsWith('/')) {
    pathname = pathname.slice(1);
  }
  return `${pathname}.md`;
};

const loadStaticPageMarkdown = async (page, baseUrl) => {
  const fullPath = path.join(STATIC_DIR, page.file);
  const content = await fs.readFile(fullPath, 'utf8');
  return content.split('{{BASE_URL}}').join(baseUrl);
};

const formatStaticPageEntry = (page, baseUrl) => {
  const url = toMarkdownUrl(page.pathname, baseUrl);
  let line = `- [${page.title}](${url})`;
  if (page.description) {
    line += `: ${page.description}`;
  }
  return line;
};

const collectStaticPageLines = (baseUrl) =>
  STATIC_PAGES.map((page) => formatStaticPageEntry(page, baseUrl));

const loadAllStaticPageMarkdown = async (baseUrl) => {
  const sections = await Promise.all(
    STATIC_PAGES.map((page) => loadStaticPageMarkdown(page, baseUrl)),
  );
  return sections.map((section) => section.trim()).filter(Boolean);
};

const writeStaticPageMarkdownFiles = async (apos, baseUrl, writeFile) => {
  await Promise.all(
    STATIC_PAGES.map(async (page) => {
      const markdown = await loadStaticPageMarkdown(page, baseUrl);
      await writeFile(apos, relativePathForPage(page), markdown);
    }),
  );
};

module.exports = {
  STATIC_PAGES,
  collectStaticPageLines,
  loadAllStaticPageMarkdown,
  loadStaticPageMarkdown,
  relativePathForPage,
  writeStaticPageMarkdownFiles,
};
