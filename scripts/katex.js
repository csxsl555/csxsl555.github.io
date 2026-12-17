'use strict';

const { createReadStream, readdirSync } = require('node:fs');
const { dirname, join } = require('node:path');

hexo.extend.generator.register('katex', () => {
  const dist = dirname(require.resolve('katex/dist/katex.min.css'));
  const fonts = readdirSync(join(dist, 'fonts')).map(name => `fonts/${name}`);

  return ['katex.min.css', ...fonts].map(file => ({
    path: `lib/katex/${file}`,
    data: () => createReadStream(join(dist, file))
  }));
});
