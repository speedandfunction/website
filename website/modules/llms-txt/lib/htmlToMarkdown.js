const { cleanText } = require('./cleanText');

const decodeEntities = (value) =>
  String(value || '')
    .replace(/&nbsp;/gu, ' ')
    .replace(/&amp;/gu, '&')
    .replace(/&lt;/gu, '<')
    .replace(/&gt;/gu, '>')
    .replace(/&quot;/gu, '"')
    .replace(/&#39;/gu, "'")
    .replace(/&apos;/gu, "'");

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
  return decodeEntities(text);
};

const looksLikeHtml = (value) => /<[!/a-z]/iu.test(String(value || ''));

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
    /<h1\b[^>]*>(?<content>[\S\s]*?)<\/h1>/giu,
    headingFormatter('#'),
  );
  text = replaceBlock(
    text,
    /<h2\b[^>]*>(?<content>[\S\s]*?)<\/h2>/giu,
    headingFormatter('##'),
  );
  text = replaceBlock(
    text,
    /<h3\b[^>]*>(?<content>[\S\s]*?)<\/h3>/giu,
    headingFormatter('###'),
  );
  text = replaceBlock(
    text,
    /<h4\b[^>]*>(?<content>[\S\s]*?)<\/h4>/giu,
    headingFormatter('####'),
  );
  return text;
};

const cellText = (html) => cleanText(stripTags(html));

const convertTableRow = (rowHtml, isHeader) => {
  const cells = [];
  let pattern = /<td\b[^>]*>(?<content>[\S\s]*?)<\/td>/giu;
  if (isHeader) {
    pattern = /<th\b[^>]*>(?<content>[\S\s]*?)<\/th>/giu;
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
  const rowPattern = /<tr\b[^>]*>(?<content>[\S\s]*?)<\/tr>/giu;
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
  html.replace(/<table\b[^>]*>(?<content>[\S\s]*?)<\/table>/giu, (match) => {
    const markdown = convertTable(match);
    if (!markdown) {
      return '\n';
    }
    return `\n\n${markdown}\n\n`;
  });

const stripNonContentBlocks = (html) => {
  let text = html;
  text = text.replace(/<script\b[\S\s]*?<\/script>/giu, '');
  text = text.replace(/<style\b[\S\s]*?<\/style>/giu, '');
  text = text.replace(/<noscript\b[\S\s]*?<\/noscript>/giu, '');
  text = text.replace(/<svg\b[\S\s]*?<\/svg>/giu, '');
  text = text.replace(/<!--[\S\s]*?-->/gu, '');
  text = text.replace(/<form\b[\S\s]*?<\/form>/giu, '\n');
  text = text.replace(/<(?:input|button|textarea|select)\b[^>]*>/giu, '');
  text = text.replace(/<\/?(?:button|textarea|select)\b[^>]*>/giu, '');
  text = text.replace(/<label\b[^>]*>(?<content>[\S\s]*?)<\/label>/giu, '\n');
  return text;
};

const convertListsAndParagraphs = (html) => {
  let text = html;
  text = text.replace(
    /<li\b[^>]*>(?<content>[\S\s]*?)<\/li>/giu,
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
    /<p\b[^>]*>(?<content>[\S\s]*?)<\/p>/giu,
    (content) => convertInline(content),
  );
  text = text.replace(/<br\s*\/?>/giu, '\n');
  text = text.replace(/<\/(?:div|section|article|header|footer)>/giu, '\n');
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
    /<blockquote\b[^>]*>(?<content>[\S\s]*?)<\/blockquote>/giu,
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
    /<pre\b[^>]*>(?<content>[\S\s]*?)<\/pre>/giu,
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
  return stripTags(text)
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
