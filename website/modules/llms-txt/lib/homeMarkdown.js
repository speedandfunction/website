const { documentToMarkdown } = require('./documentToMarkdown');

const buildHomeSimplifiedMarkdown = (baseUrl) =>
  [
    '# Speed & Function — Co-Creating Software That Amplifies Purpose',
    '',
    '> We co-create software that amplifies purpose. For 17 years, S&F has ' +
      'partnered with organizations to design, build, and scale products ' +
      'that matter.',
    '',
    'The New Site Is On Its Way',
    '',
    '## Software that carries your mission further.',
    '',
    'For over a decade S&F has partnered with purpose-driven companies to ' +
      'design, build, and scale products that matter.',
    '',
    '## Explore',
    '',
    `- [01 — Website Development and Maintenance]` +
      `(${baseUrl}/landings/apostrophe.md)`,
    `- [02 — Case Studies](${baseUrl}/cases.md)`,
    `- [03 — Careers](${baseUrl}/careers.md)`,
    '',
    '## Contact',
    '',
    '- Email: letschat@speedandfunction.com',
    '- LinkedIn: https://www.linkedin.com/company/speed-and-function/posts/',
    `- [Let's Talk](${baseUrl}/let-s-talk.md)`,
    `- [Privacy Policy](${baseUrl}/privacy-policy.md)`,
    '',
  ].join('\n');

const isHomeDocument = (doc) => {
  if (!doc) {
    return false;
  }
  if (doc.slug === '/') {
    return true;
  }
  return doc.level === 0;
};

const homeDocumentToMarkdown = (doc, baseUrl) => {
  if (!doc) {
    return buildHomeSimplifiedMarkdown(baseUrl);
  }
  if (doc.type === 'home-simplified') {
    return buildHomeSimplifiedMarkdown(baseUrl);
  }
  return documentToMarkdown(doc);
};

module.exports = {
  buildHomeSimplifiedMarkdown,
  homeDocumentToMarkdown,
  isHomeDocument,
};
