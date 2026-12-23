import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Moves the inlined game to the end of the page, so the loading screen shows while the rest is still arriving. */
const loadingScreenFirst: Plugin = {
  name: 'loading-screen-first', enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html'];
    if (page?.type !== 'asset') throw new Error('No index.html to finish');
    const html = String(page.source), start = html.indexOf('<script type="module"'), end = html.indexOf('</script>', start) + '</script>'.length, last = html.lastIndexOf('</body>');
    if (start < 0 || last < end) throw new Error('The game script is not where it should be');
    page.source = html.slice(0, start) + html.slice(end, last) + html.slice(start, end) + html.slice(last);
  },
};

export default defineConfig({ assetsInclude: ['**/*.bin'], plugins: [viteSingleFile(), loadingScreenFirst], build: { target: 'es2022' } });
