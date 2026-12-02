const { cleanText } = require('./cleanText');

const ENTITY_MAP = {
  '&nbsp;': ' ',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
};

const decodeEntities = (value) => {
  let text = String(value || '');
  Object.keys(ENTITY_MAP).forEach((entity) => {
    const replacement = ENTITY_MAP[entity];
    text = text.split(entity).join(replacement);
  });
  // Decode &amp; last so earlier replacements cannot reintroduce entities.
  text = text.split('&amp;').join('&');
  return text;
};

const stripTags = (value) => {
  const source = String(value || '');
  let text = '';
  let index = 0;
  while (index < source.length) {
    const openIndex = source.indexOf('<', index);
    if (openIndex === -1) {
      text += source.slice(index);
      break;
    }
    text += source.slice(index, openIndex);
    const closeIndex = source.indexOf('>', openIndex + 1);
    if (closeIndex === -1) {
      text += source.slice(openIndex);
      break;
    }
    index = closeIndex + 1;
  }
  return text;
};

const looksLikeHtml = (value) => /<[!/a-z]/iu.test(String(value || ''));

const removeUntilStable = (html, pattern, replacement) => {
  let text = html;
  let previous = null;
  while (text !== previous) {
    previous = text;
    text = text.replace(pattern, replacement);
  }
  return text;
};

const convertInline = (html) => {
  let text = String(html || '');
  text = text.replace(
    /<a\b[^>]*href=["'](?<href>[^"']+)["'][^>]*>(?<label>[\S\s]*?)<\/a>/giu,
    (match, href, label) => {
      const linkLabel = cleanText(stripTags(label));
      if (!linkLabel) {
        return href;
      }
      return `[${linkLabel}](${href})`;
    },
  );
  text = text.replace(
    /<(?:strong|b)\b[^>]*>(?<content>[\S\s]*?)<\/(?:strong|b)>/giu,
    (match, content) => `**${cleanText(stripTags(content))}**`,
  );
  text = text.replace(
    /<(?:em|i)\b[^>]*>(?<content>[\S\s]*?)<\/(?:em|i)>/giu,
    (match, content) => `*${cleanText(stripTags(content))}*`,
  );
  text = text.replace(
    /<code\b[^>]*>(?<content>[\S\s]*?)<\/code>/giu,
    (match, content) => `\`${cleanText(stripTags(content))}\``,
  );
  return cleanText(stripTags(text));
};

const replaceBlock = (html, pattern, formatter) =>
  html.replace(pattern, (match, content) => {
    const converted = formatter(content);
    if (!converted) {
      return '\n';
    }
    return `\n\n${converted}\n\n`;
  });

const headingFormatter = (prefix) => (content) => {
  const heading = convertInline(content);
  if (!heading) {
    return '';
  }
  return `${prefix} ${heading}`;
};

const convertHeadings = (html) => {
  let text = html;
  text = replaceBlock(
    text,
    /<h1\b[^>]*>(?<content>[\S\s]*?)<\/h1\s*>/giu,
    headingFormatter('#'),
  );
  text = replaceBlock(
    text,
    /<h2\b[^>]*>(?<content>[\S\s]*?)<\/h2\s*>/giu,
    headingFormatter('##'),
  );
  text = replaceBlock(
    text,
    /<h3\b[^>]*>(?<content>[\S\s]*?)<\/h3\s*>/giu,
    headingFormatter('###'),
  );
  text = replaceBlock(
    text,
    /<h4\b[^>]*>(?<content>[\S\s]*?)<\/h4\s*>/giu,
    headingFormatter('####'),
  );
  return text;
};

const cellText = (html) => cleanText(stripTags(html));

const convertTableRow = (rowHtml, isHeader) => {
  const cells = [];
  let pattern = /<td\b[^>]*>(?<content>[\S\s]*?)<\/td\s*>/giu;
  if (isHeader) {
    pattern = /<th\b[^>]*>(?<content>[\S\s]*?)<\/th\s*>/giu;
  }
  let match = pattern.exec(rowHtml);
  while (match) {
    cells.push(cellText(match.groups?.content || match[1] || ''));
    match = pattern.exec(rowHtml);
  }
  if (!cells.length) {
    return '';
  }
  return `| ${cells.join(' | ')} |`;
};

const convertTable = (tableHtml) => {
  const rows = [];
  const rowPattern = /<tr\b[^>]*>(?<content>[\S\s]*?)<\/tr\s*>/giu;
  let match = rowPattern.exec(tableHtml);
  let headerDone = false;
  while (match) {
    const rowHtml = match.groups?.content || match[1] || '';
    const hasHeader = /<th\b/iu.test(rowHtml);
    const line = convertTableRow(rowHtml, hasHeader);
    if (line) {
      rows.push(line);
      if (hasHeader && !headerDone) {
        const columnCount = (line.match(/\|/gu) || []).length - 1;
        rows.push(`| ${Array(columnCount).fill('---').join(' | ')} |`);
        headerDone = true;
      }
    }
    match = rowPattern.exec(tableHtml);
  }
  if (!rows.length) {
    return '';
  }
  return rows.join('\n');
};

const convertTables = (html) =>
  html.replace(/<table\b[^>]*>(?<content>[\S\s]*?)<\/table\s*>/giu, (match) => {
    const markdown = convertTable(match);
    if (!markdown) {
      return '\n';
    }
    return `\n\n${markdown}\n\n`;
  });

const stripNonContentBlocks = (html) => {
  let text = html;
  // Closing tags use [^>]* so variants like </script\t\n bar> are removed.
  text = removeUntilStable(
    text,
    /<script\b[^>]*>[\S\s]*?<\/script[^>]*>/giu,
    '',
  );
  text = removeUntilStable(text, /<style\b[^>]*>[\S\s]*?<\/style[^>]*>/giu, '');
  text = removeUntilStable(
    text,
    /<noscript\b[^>]*>[\S\s]*?<\/noscript[^>]*>/giu,
    '',
  );
  text = removeUntilStable(text, /<svg\b[^>]*>[\S\s]*?<\/svg[^>]*>/giu, '');
  text = removeUntilStable(text, /<!--[\S\s]*?-->/gu, '');
  text = removeUntilStable(text, /<form\b[^>]*>[\S\s]*?<\/form[^>]*>/giu, '\n');
  text = text.replace(/<(?:input|button|textarea|select)\b[^>]*>/giu, '');
  text = text.replace(/<\/(?:button|textarea|select)[^>]*>/giu, '');
  text = text.replace(
    /<label\b[^>]*>(?<content>[\S\s]*?)<\/label[^>]*>/giu,
    '\n',
  );
  return text;
};

const convertListsAndParagraphs = (html) => {
  let text = html;
  text = text.replace(
    /<li\b[^>]*>(?<content>[\S\s]*?)<\/li\s*>/giu,
    (match, content) => {
      const item = convertInline(content);
      if (!item) {
        return '';
      }
      return `\n- ${item}`;
    },
  );
  text = text.replace(/<\/?(?:ul|ol)\b[^>]*>/giu, '\n');
  text = replaceBlock(
    text,
    /<p\b[^>]*>(?<content>[\S\s]*?)<\/p\s*>/giu,
    (content) => convertInline(content),
  );
  text = text.replace(/<br\s*\/?>/giu, '\n');
  text = text.replace(/<\/(?:div|section|article|header|footer)\s*>/giu, '\n');
  text = text.replace(
    /<(?:div|section|article|header|footer)\b[^>]*>/giu,
    '\n',
  );
  return text;
};

const convertBlocks = (html) => {
  let text = stripNonContentBlocks(html);
  text = convertTables(text);
  text = convertHeadings(text);
  text = replaceBlock(
    text,
    /<blockquote\b[^>]*>(?<content>[\S\s]*?)<\/blockquote\s*>/giu,
    (content) => {
      const quote = convertInline(content);
      if (!quote) {
        return '';
      }
      return `> ${quote}`;
    },
  );
  text = replaceBlock(
    text,
    /<pre\b[^>]*>(?<content>[\S\s]*?)<\/pre\s*>/giu,
    (content) => {
      const code = stripTags(content).trim();
      if (!code) {
        return '';
      }
      return `\`\`\`\n${code}\n\`\`\``;
    },
  );
  return convertListsAndParagraphs(text);
};

const htmlToMarkdown = (html) => {
  const source = String(html || '');
  if (!source.trim()) {
    return '';
  }
  if (!looksLikeHtml(source)) {
    return source.trim();
  }
  const text = convertBlocks(source);
  return decodeEntities(stripTags(text))
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/gu, '\n\n')
    .trim();
};

module.exports = {
  htmlToMarkdown,
  looksLikeHtml,
};
