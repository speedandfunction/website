const { pieceManagers } = require('./pieceManagers');

const normalizePath = (pathname) => {
  if (!pathname || pathname === '/') {
    return '/';
  }
  let path = pathname;
  if (!path.startsWith('/')) {
    path = `/${path}`;
  }
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  return path;
};

const piecePathname = (piece) => {
  // eslint-disable-next-line no-underscore-dangle
  const url = piece && piece._url;
  if (!url) {
    return '';
  }
  if (url.startsWith('/')) {
    return normalizePath(url);
  }
  try {
    return normalizePath(new URL(url).pathname);
  } catch (error) {
    if (error) {
      return '';
    }
    return '';
  }
};

const isPublicDoc = (doc) => {
  if (!doc) {
    return false;
  }
  if (!doc.visibility) {
    return true;
  }
  return doc.visibility === 'public';
};

const findPage = async (apos, req, path) => {
  const bySlug = await apos.page.find(req, { slug: path }).toObject();
  if (bySlug && isPublicDoc(bySlug)) {
    return bySlug;
  }
  if (path === '/') {
    const home = await apos.page.find(req, { level: 0 }).toObject();
    if (home && isPublicDoc(home)) {
      return home;
    }
  }
  return null;
};

const findPiece = async (apos, req, path) => {
  const segments = path.split('/').filter(Boolean);
  if (!segments.length) {
    return null;
  }
  const slug = segments[segments.length - 1];
  const matches = await Promise.all(
    pieceManagers(apos).map(async (manager) => {
      const piece = await manager.find(req, { slug }).toObject();
      if (!piece || !isPublicDoc(piece)) {
        return null;
      }
      if (piecePathname(piece) === path) {
        return piece;
      }
      return null;
    }),
  );
  return matches.find(Boolean) || null;
};

const resolveDocument = async (apos, req, pathname) => {
  const path = normalizePath(pathname);
  const page = await findPage(apos, req, path);
  if (page) {
    return page;
  }
  return findPiece(apos, req, path);
};

module.exports = {
  normalizePath,
  resolveDocument,
};
