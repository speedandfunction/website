const { areaToMarkdown, isArea } = require('./areaToMarkdown');
const { cleanText, normalizeLineTerminators } = require('./cleanText');

const pushSection = (lines, heading, body) => {
  const text = String(body || '').trim();
  if (!text) {
    return;
  }
  lines.push(`## ${heading}`, '', text, '');
};

const formatBulletBlock = (value) => {
  const text = String(value || '').trim();
  if (!text) {
    return '';
  }
  return text
    .split(/\n+/u)
    .map((line) => cleanText(line))
    .filter(Boolean)
    .map((line) => {
      if (line.startsWith('- ') || line.startsWith('* ')) {
        return line;
      }
      return `- ${line}`;
    })
    .join('\n');
};

const blogToMarkdown = (doc) => {
  const lines = [`# ${cleanText(doc.title)}`, ''];
  const excerpt = String(doc.excerpt || '').trim();
  if (excerpt) {
    lines.push(excerpt, '');
  }
  if (Array.isArray(doc.notes) && doc.notes.length) {
    lines.push("## In this note, we'll cover", '');
    doc.notes.forEach((note) => {
      const noteText = cleanText(note && note.text);
      if (noteText) {
        lines.push(`- ${noteText}`);
      }
    });
    lines.push('');
  }
  const body = areaToMarkdown(doc.body);
  if (body) {
    lines.push(body, '');
  }
  return `${lines.join('\n').trim()}\n`;
};

const caseMetaLines = (doc) => {
  const lines = [];
  const heading =
    cleanText(doc.portfolioTitle) || cleanText(doc.title) || 'Case Study';
  lines.push(`# ${heading}`, '');

  if (cleanText(doc.title) && cleanText(doc.title) !== heading) {
    lines.push(`Client: ${cleanText(doc.title)}`, '');
  }

  const descriptor = String(doc.descriptor || '').trim();
  if (descriptor) {
    lines.push(descriptor, '');
  }

  // eslint-disable-next-line no-underscore-dangle
  const industry = (doc._industry || [])
    .map((item) => cleanText(item.title))
    .filter(Boolean);
  if (industry.length) {
    lines.push(`Industry: ${industry.join(', ')}`, '');
  }

  // eslint-disable-next-line no-underscore-dangle
  const stack = (doc._stack || [])
    .map((item) => cleanText(item.title))
    .filter(Boolean);
  if (stack.length) {
    lines.push(`Tech stack: ${stack.join(', ')}`, '');
  }
  return lines;
};

const caseStudyToMarkdown = (doc) => {
  const lines = caseMetaLines(doc);
  pushSection(lines, 'Objective', doc.objective);
  pushSection(lines, 'Challenge', doc.challenge);
  pushSection(lines, 'Solution', doc.solution);
  pushSection(lines, 'Results', formatBulletBlock(doc.results));

  if (doc.clientWebsite) {
    lines.push(`Client website: ${doc.clientWebsite}`, '');
  }
  if (doc.prodLink) {
    lines.push(`Production: ${doc.prodLink}`, '');
  }
  if (doc.fullStoryUrl) {
    lines.push(`Full story: ${doc.fullStoryUrl}`, '');
  }

  return `${lines.join('\n').trim()}\n`;
};

const pageAreasToMarkdown = (doc) => {
  const preferredKeys = ['header', 'main', 'mainContent', 'content', 'body'];
  const chunks = [];
  const seen = new Set();

  preferredKeys.forEach((key) => {
    if (!isArea(doc[key])) {
      return;
    }
    seen.add(key);
    const markdown = areaToMarkdown(doc[key]);
    if (markdown) {
      chunks.push(markdown);
    }
  });

  Object.keys(doc).forEach((key) => {
    if (seen.has(key) || !isArea(doc[key])) {
      return;
    }
    const markdown = areaToMarkdown(doc[key]);
    if (markdown) {
      chunks.push(markdown);
    }
  });

  return chunks.join('\n\n');
};

const appendNumbers = (lines, numbers) => {
  if (!Array.isArray(numbers) || !numbers.length) {
    return;
  }
  numbers.forEach((item) => {
    const value = cleanText(item && item.value);
    const label = cleanText(item && item.label);
    if (!value && !label) {
      return;
    }
    if (value && label) {
      lines.push(`- **${value}**: ${label}`);
      return;
    }
    lines.push(`- ${value || label}`);
  });
  lines.push('');
};

const appendFeatured = (lines, featured) => {
  if (!Array.isArray(featured) || !featured.length) {
    return;
  }
  lines.push('## Featured Projects', '');
  featured.forEach((item) => {
    const title = cleanText(
      (item && item.portfolioTitle) || (item && item.title),
    );
    if (title) {
      lines.push(`- ${title}`);
    }
  });
  lines.push('');
};

const pageFieldsToMarkdown = (doc) => {
  const lines = [];
  const heading = cleanText(doc.heading);
  if (heading) {
    lines.push(`## ${heading}`, '');
  }
  const description = String(doc.description || '').trim();
  if (description) {
    lines.push(description, '');
  }
  appendNumbers(lines, doc.numbers);
  // eslint-disable-next-line no-underscore-dangle
  appendFeatured(lines, doc._featuredCases);
  return lines.join('\n');
};

const pageToMarkdown = (doc) => {
  const lines = [`# ${cleanText(doc.title)}`, ''];
  const description = cleanText(doc.seoDescription);
  if (description) {
    lines.push(`> ${description}`, '');
  }
  const fields = pageFieldsToMarkdown(doc);
  if (fields) {
    lines.push(fields, '');
  }
  const body = pageAreasToMarkdown(doc);
  if (body) {
    lines.push(body, '');
  }
  return `${lines.join('\n').trim()}\n`;
};

const documentToMarkdown = (doc) => {
  if (!doc) {
    return '';
  }
  let markdown = '';
  if (doc.type === 'blog') {
    markdown = blogToMarkdown(doc);
  } else if (doc.type === 'case-studies') {
    markdown = caseStudyToMarkdown(doc);
  } else {
    markdown = pageToMarkdown(doc);
  }
  return normalizeLineTerminators(markdown)
    .replace(/\n{3,}/gu, '\n\n')
    .trimEnd()
    .concat('\n');
};

module.exports = {
  documentToMarkdown,
};
