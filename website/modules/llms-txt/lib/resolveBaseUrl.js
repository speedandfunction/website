const resolveBaseUrl = (apos, req) => {
  try {
    const { origin } = new URL(apos.baseUrl || '');
    if (origin && origin !== 'null') {
      return origin;
    }
  } catch (error) {
    apos.util.warn('Invalid baseUrl for llms.txt route', error);
  }
  return `${req.protocol}://${req.get('host')}`;
};

module.exports = {
  resolveBaseUrl,
};
