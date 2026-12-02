const pieceManagers = (apos) =>
  Object.values(apos.doc.managers).filter((manager) => {
    if (!apos.instanceOf(manager, '@apostrophecms/piece-type')) {
      return false;
    }
    // eslint-disable-next-line no-underscore-dangle
    return !manager.__meta.name.startsWith('@apostrophecms/');
  });

module.exports = {
  pieceManagers,
};
