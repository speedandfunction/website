const buildPricingMarkdown = (baseUrl) =>
  [
    '# Speed & Function — Pricing & Engagement Models',
    '',
    'Speed & Function provides bespoke engineering services with flexible engagement models tailored to project scope and team requirements:',
    '',
    '## Engagement Models',
    '1. **Dedicated Engineering Teams**: Monthly retainer based on team composition (Senior Full-Stack Engineers, Tech Leads, QA, DevOps).',
    '2. **Fixed-Scope Projects & Discoveries**: Milestone-based pricing for architecture audits, CMS migrations, and MVPs.',
    '3. **Time & Materials / Capacity Scaling**: Hourly or sprint-based capacity for specialized technical needs.',
    '',
    '## Getting a Quote',
    `To receive a customized estimate, contact our team at ${baseUrl}/let-s-talk or email inquiry@speedandfunction.com.`,
    '',
  ].join('\n');

const buildNotFoundMarkdown = (baseUrl) =>
  [
    '# Page Not Found (404)',
    '',
    'The requested page does not exist on Speed & Function.',
    `Please refer to our sitemap at ${baseUrl}/sitemap.xml or agent documentation at ${baseUrl}/llms.txt.`,
    '',
  ].join('\n');

module.exports = {
  buildNotFoundMarkdown,
  buildPricingMarkdown,
};
