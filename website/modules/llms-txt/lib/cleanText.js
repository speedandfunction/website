const normalizeLineTerminators = (value) =>
  String(value || '')
    .replace(/\u2028/gu, '\n')
    .replace(/\u2029/gu, '\n\n');

const cleanText = (value) =>
  normalizeLineTerminators(value)
    .replace(/[\n\r]+/gu, ' ')
    .trim();

module.exports = {
  cleanText,
  normalizeLineTerminators,
};
