import { build } from 'esbuild';
import fs from 'node:fs';
// Pictures in src/tex/ replace the drawn textures of the same name.
const texFiles = { name: 'tex', setup(b) { b.onResolve({ filter: /^tex-files$/ }, () => ({ path: 'tex', namespace: 'tex' })); b.onLoad({ filter: /.*/, namespace: 'tex' }, () => { const d = 'src/tex', o = {}; for (const f of fs.existsSync(d) ? fs.readdirSync(d) : []) { const m = f.match(/^(\w+)\.(webp|png|jpg)$/); if (m) o[m[1]] = `data:image/${m[2] === 'jpg' ? 'jpeg' : m[2]};base64,` + fs.readFileSync(d + '/' + f).toString('base64'); } return { contents: 'export default ' + JSON.stringify(o) }; }); } };
const r = await build({ plugins: [texFiles], entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'none' });
const font = fs.readFileSync('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2').toString('base64');
const html = fs.readFileSync('src/index.html', 'utf8').replace('__FONT__', () => font).replace('__SCRIPT__', () => r.outputFiles[0].text);
fs.mkdirSync('dist', { recursive: true });
// The published page: the same game, plus the picture and words that Discord and WhatsApp show under a link.
const SITE = 'https://szzcloud.github.io/punch-putt/', say = 'Mini golf where you punch your friends. Up to 6 players, on your phone, nothing to install.';
const page = html.replace('</title>', () => `</title>\n<meta name="description" content="${say}">\n<meta property="og:type" content="website">\n<meta property="og:title" content="Punch Putt">\n<meta property="og:description" content="${say}">\n<meta property="og:url" content="${SITE}">\n<meta property="og:image" content="${SITE}preview.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="theme-color" content="#ff2f7d">`);
fs.writeFileSync('dist/index.html', page); fs.writeFileSync('index.html', page);
// A copy without rooms, for places that block direct links between players (such as a claude.ai page).
const about = 'Punch Putt, a cartoon mini golf game for phones and computers. Chase your ball to the flag across eleven maps, five of them inspired by Mumbai, grab power boxes, pay off the police, and dodge punches from AI players. This copy is for solo play against AI players.';
fs.writeFileSync('dist/solo.html', html.replace('</title>', () => `</title>\n<meta name="claude:search" content="${about}">`).replace('<body>', '<body class="solo">').replace('<p id="note" hidden></p>', '<p id="note">This copy is for playing against AI. Friends can join in the full version.</p>'));
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
