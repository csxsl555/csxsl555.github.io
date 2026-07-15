// Inject lodash into template locals for indigo theme compatibility
// Hexo 6+ removed lodash from template globals
const _ = require('lodash');
hexo.extend.filter.register('template_locals', function(locals) {
  locals._ = _;
  return locals;
});
