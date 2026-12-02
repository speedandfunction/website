const {
  regenerateAllMarkdown,
  regenerateDocFromPublish,
  removeDocAndRefreshIndex,
  shouldGenerateDoc,
  writeIndexFiles,
} = require('./regenerateMarkdown');

const safeRun = async (self, message, action) => {
  try {
    await action();
  } catch (error) {
    self.apos.util.error(message, error);
  }
};

const writeMarkdownOnPublish = (self) => async (req, data) => {
  await safeRun(self, 'Failed to regenerate markdown on publish', () =>
    regenerateDocFromPublish(self, data.published),
  );
};

const removeMarkdownOnDelete = (self) => async (req, doc) => {
  if (!shouldGenerateDoc(self.apos, doc)) {
    return;
  }
  await safeRun(self, 'Failed to remove markdown on delete', () =>
    removeDocAndRefreshIndex(self, doc),
  );
};

const removeMarkdownOnArchive = (self) => async (req, doc) => {
  if (!shouldGenerateDoc(self.apos, doc)) {
    return;
  }
  await safeRun(self, 'Failed to remove markdown on archive', () =>
    removeDocAndRefreshIndex(self, doc),
  );
};

const refreshIndexMarkdownOnGlobalPublish = (self) => async () => {
  await safeRun(
    self,
    'Failed to regenerate llms index on global publish',
    () => {
      const req = self.apos.task.getReq({ mode: 'published' });
      return writeIndexFiles(self, req);
    },
  );
};

const seedMarkdownFiles = (self) => async () => {
  await safeRun(self, 'Failed to seed Markdown files on startup', async () => {
    await regenerateAllMarkdown(self);
    self.apos.util.info('Generated Markdown files under public/ for llms.txt');
  });
};

const createPublishHandlers = (self) => ({
  '@apostrophecms/doc-type:afterPublish': {
    writeMarkdownOnPublish: writeMarkdownOnPublish(self),
  },
  '@apostrophecms/doc-type:afterDelete': {
    removeMarkdownOnDelete: removeMarkdownOnDelete(self),
  },
  '@apostrophecms/doc-type:afterArchive': {
    removeMarkdownOnArchive: removeMarkdownOnArchive(self),
  },
  '@apostrophecms/global:afterPublish': {
    refreshIndexMarkdownOnGlobalPublish:
      refreshIndexMarkdownOnGlobalPublish(self),
  },
  'apostrophe:ready': {
    seedMarkdownFiles: seedMarkdownFiles(self),
  },
});

module.exports = {
  createPublishHandlers,
};
