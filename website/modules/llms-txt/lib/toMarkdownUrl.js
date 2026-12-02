const toAbsolute = (url, baseUrl) => {
  if (url && url.startsWith('/')) {
    return baseUrl + url;
  }
  return url;
};

const pathFromUrl = (url, baseUrl) => {
  if (!url) {
    return '/';
  }
  if (url.startsWith('/')) {
    return url;
  }
  try {
    const parsed = new URL(url, baseUrl);
    return parsed.pathname || '/';
  } catch (error) {
    if (error) {
      return url || '/';
    }
    return '/';
  }
};

const toMarkdownUrl = (url, baseUrl) => {
  const absolute = toAbsolute(url, baseUrl);
  const pathname = pathFromUrl(absolute, baseUrl);
  if (pathname === '/' || pathname === '') {
    return `${baseUrl}/index.md`;
  }
  let pathWithoutSlash = pathname;
  if (pathWithoutSlash.endsWith('/')) {
    pathWithoutSlash = pathWithoutSlash.slice(0, -1);
  }
  return `${baseUrl}${pathWithoutSlash}.md`;
};

module.exports = {
  toAbsolute,
  toMarkdownUrl,
};
