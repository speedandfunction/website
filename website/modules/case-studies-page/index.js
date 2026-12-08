const ListingService = require('./services/ListingService');
const NavigationService = require('./services/NavigationService');
const UrlService = require('./services/UrlService');

const PAGE_CACHE_MAX_AGE = 60;

const runSetupShowData = async function (self, req) {
  try {
    const navigation = await NavigationService.getNavigationDataForPage(
      req,
      self.apos,
      self,
    );
    UrlService.attachShowData(req, navigation);
  } catch (error) {
    self.apos.util.error('Error calculating navigation data:', error);
    UrlService.attachShowData(req, { prev: null, next: null });
  }
};

/*
 * Match listing and show URLs under /cases without catching unrelated paths.
 */
const isCasesPath = function (req) {
  const requestPath = req.path || '';
  if (requestPath === '/cases') {
    return true;
  }
  return requestPath.startsWith('/cases/');
};

/*
 * Apostrophe admin/preview params (aposMode, aposEdit, aposRefresh,
 * aposLocale, …). Everything else on /cases?* is treated as bot abuse;
 * filters are client-side.
 */
const isPermittedCasesQueryParam = function (key) {
  return key.startsWith('apos');
};

const hasBlockedQueryParams = function (req) {
  return Object.keys(req.query || {}).some(
    (key) => !isPermittedCasesQueryParam(key),
  );
};

const sendCasesBotBlockedResponse = function (req, res) {
  const baseUrl = `${req.protocol}://${req.get('Host')}`;
  const casesUrl = `${baseUrl}/cases`;
  return res
    .status(403)
    .send(
      'Your request looks like a denial attack. Please go to the ' +
        `<a href="${casesUrl}">Case Studies page</a> and select the ` +
        'categories there.',
    );
};

module.exports = {
  extend: '@apostrophecms/piece-page-type',
  options: {
    label: 'Case Studies Page',
    pluralLabel: 'Case Studies Pages',
    pieces: 'case-studies',
    piecesFiltersUrl: '/case-studies',
  },
  /*
   * Block /cases?* query-string requests except Apostrophe admin/preview
   * params. Logged-in editors are never blocked. Filters are client-side.
   */
  middleware(_self) {
    return {
      checkBot(req, res, next) {
        if (!isCasesPath(req)) {
          return next();
        }
        if (req.user) {
          return next();
        }
        if (!hasBlockedQueryParams(req)) {
          return next();
        }
        return sendCasesBotBlockedResponse(req, res);
      },
    };
  },
  fields: {
    add: {
      heading: {
        label: 'Heading',
        type: 'string',
        textarea: true,
      },
      description: {
        label: 'Description',
        type: 'string',
        textarea: true,
      },
      numbers: {
        label: 'Numbers',
        type: 'array',
        titleField: 'value',
        inline: true,
        style: 'table',
        fields: {
          add: {
            value: {
              label: 'Value',
              type: 'string',
              required: true,
            },
            label: {
              label: 'Label',
              type: 'string',
              required: true,
            },
          },
        },
      },
      _featuredCases: {
        label: 'Featured Projects',
        type: 'relationship',
        withType: 'case-studies',
        help: 'Case studies displayed in the featured slider below the numbers.',
        projection: {
          title: 1,
          clientWebsite: 1,
          picture: 1,
          portfolioTitle: 1,
          fullStoryUrl: 1,
          _url: 1,
        },
      },
    },
    remove: ['orphan'],
    group: {
      basics: {
        fields: ['heading', 'description', 'numbers', '_featuredCases'],
      },
    },
  },

  methods(self) {
    return {
      async indexPage(req) {
        await self.beforeIndex(req);
        let template = 'index';
        if (self.apos.util.isAjaxRequest(req)) {
          template = 'indexAjax';
        }
        self.setTemplate(req, template);
      },
      async beforeIndex(req) {
        const listing = await ListingService.loadListingData(self, req);
        req.data = {
          ...req.data,
          ...listing,
          totalPieces: listing.pieces.length,
          totalPages: 1,
          currentPage: 1,
        };

        UrlService.attachIndexData(req, {
          industry: {},
          stack: {},
          caseStudyType: {},
          partner: {},
        });
      },
      async beforeShow(req) {
        await self.setupShowData(req);
      },
      setupShowData(req) {
        return runSetupShowData(self, req);
      },
    };
  },

  handlers(self) {
    const clearCaches = function () {
      ListingService.clearListingCache();
      NavigationService.clearNavigationCache();
    };
    return {
      /*
       * Scope HTTP page caching to this page type only. setMaxAge sends
       * `Cache-Control: max-age` for cacheable anonymous requests and
       * `no-store` otherwise (editors, sessions with state).
       */
      '@apostrophecms/page:serve': {
        setCaseStudiesCacheHeaders(req) {
          if (req.data.page && req.data.page.type === 'case-studies-page') {
            self.setMaxAge(req, PAGE_CACHE_MAX_AGE);
          }
        },
      },
      'case-studies:afterSave': { clearCaches },
      'case-studies:afterDelete': { clearCaches },
      'cases-tags:afterSave': { clearCaches },
      'cases-tags:afterDelete': { clearCaches },
      'business-partner:afterSave': { clearCaches },
      'business-partner:afterDelete': { clearCaches },
    };
  },
};
