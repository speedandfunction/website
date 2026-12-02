const { cleanText } = require('./cleanText');
const { htmlToMarkdown, looksLikeHtml } = require('./htmlToMarkdown');

const SKIP_WIDGET_TYPES = new Set([
  'whitespace',
  '@apostrophecms/image',
  '@apostrophecms/video',
  'map',
]);

const SKIP_KEYS = new Set([
  '_id',
  'metaType',
  'type',
  'pieceType',
  'visibility',
  'orphans',
  'archived',
  'aposDocId',
  'aposLocale',
  'aposMode',
  'createdAt',
  'updatedAt',
  'cacheInvalidatedAt',
  'theme',
  'linkType',
  'rowsDisplay',
  'cardsPerRow',
  'target',
  'showCounter',
  'showExpandable',
  'ctaTextMobile',
  'buttonStyle',
  'alignment',
  'buttonConfig',
  'buttonAlignment',
]);

const HEADING_KEYS = new Set(['heading', 'title', 'cardTitle', 'subtitle']);

const STYLE_NOISE_VALUES = new Set([
  'btn-dark',
  'sf-button_underline',
  'left',
  'right',
  'center',
  'dark',
  'light',
  'page',
  'file',
  'custom',
  'rows',
  'cards',
]);

const isPlainObject = (value) =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isNoiseString = (value) => {
  if (typeof value !== 'string') {
    return false;
  }
  const text = value.trim();
  if (!text) {
    return true;
  }
  if (text.startsWith('widget.')) {
    return true;
  }
  if (text.startsWith('#')) {
    return true;
  }
  if (STYLE_NOISE_VALUES.has(text)) {
    return true;
  }
  return /^[\da-z]{16,}$/iu.test(text);
};

const isArea = (value) => {
  if (!isPlainObject(value)) {
    return false;
  }
  if (!Array.isArray(value.items)) {
    return false;
  }
  if (value.metaType === 'area') {
    return true;
  }
  if (!value.items.length) {
    return false;
  }
  return Boolean(value.items[0] && value.items[0].type);
};

const relationshipTitles = (value) => {
  if (!Array.isArray(value)) {
    return '';
  }
  const titles = value
    .map((item) => cleanText(item && item.title))
    .filter(Boolean);
  if (!titles.length) {
    return '';
  }
  return titles.map((title) => `- ${title}`).join('\n');
};

const formatStringField = (key, value) => {
  const text = String(value || '').trim();
  if (!text || isNoiseString(text)) {
    return '';
  }
  if (looksLikeHtml(text)) {
    return htmlToMarkdown(text);
  }
  if (HEADING_KEYS.has(key)) {
    if (key === 'subtitle') {
      return `### ${cleanText(text)}`;
    }
    return `## ${cleanText(text)}`;
  }
  if (/link$/iu.test(key) || key === 'ctaLink' || key === 'customUrl') {
    const href = cleanText(text);
    if (href.startsWith('/') || href.startsWith('http')) {
      return `[${href}](${href})`;
    }
  }
  if (text.includes('\n')) {
    return text
      .split(/\n+/u)
      .map((line) => cleanText(line))
      .filter((line) => line && !isNoiseString(line))
      .join('\n\n');
  }
  return cleanText(text);
};

const valueToMarkdown = (key, value) => {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'boolean' || typeof value === 'number') {
    return '';
  }
  if (typeof value === 'string') {
    return formatStringField(key, value);
  }
  if (isArea(value)) {
    return areaToMarkdown(value);
  }
  if (Array.isArray(value)) {
    if (!value.length) {
      return '';
    }
    if (isPlainObject(value[0]) && value[0].title && value[0].type) {
      return relationshipTitles(value);
    }
    return value
      .map((item) => {
        if (typeof item === 'string') {
          return formatStringField(key, item);
        }
        if (isPlainObject(item)) {
          return objectToMarkdown(item);
        }
        return '';
      })
      .filter(Boolean)
      .join('\n\n');
  }
  if (isPlainObject(value)) {
    return objectToMarkdown(value);
  }
  return '';
};

const objectToMarkdown = (object) => {
  const lines = [];
  Object.keys(object).forEach((key) => {
    if (SKIP_KEYS.has(key)) {
      return;
    }
    if (key.endsWith('Ids') || key.endsWith('Id')) {
      return;
    }
    if (key.startsWith('_') && key !== '_url') {
      const related = relationshipTitles(object[key]);
      if (related) {
        lines.push(related);
      }
      return;
    }
    const markdown = valueToMarkdown(key, object[key]);
    if (markdown) {
      lines.push(markdown);
    }
  });
  return lines.join('\n\n');
};

const widgetToMarkdown = (widget) => {
  if (!widget || !widget.type) {
    return '';
  }
  if (SKIP_WIDGET_TYPES.has(widget.type)) {
    return '';
  }
  if (widget.type === '@apostrophecms/rich-text') {
    return htmlToMarkdown(widget.content);
  }
  if (widget.type === '@apostrophecms/html') {
    return htmlToMarkdown(widget.code);
  }
  return objectToMarkdown(widget);
};

const areaToMarkdown = (area) => {
  if (!isArea(area)) {
    return '';
  }
  return area.items.map(widgetToMarkdown).filter(Boolean).join('\n\n');
};

module.exports = {
  areaToMarkdown,
  isArea,
  objectToMarkdown,
};
