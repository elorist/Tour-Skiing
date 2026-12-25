const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { extname, resolve, sep } = require('node:path');
const root = resolve(__dirname, '../docs');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};

// Use the same subdirectory as GitHub Pages to catch accidental root-relative links.
function serve(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      const prefix = '/Tour-Skiing/';
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (path === '/' || path === '/Tour-Skiing') {
        return res.writeHead(302, { Location: prefix }).end();
      }
      const file = resolve(root, path.slice(prefix.length) || 'index.html');
      const type = types[extname(file)];
      if (!path.startsWith(prefix) || !file.startsWith(root + sep) || !type) throw Error();
      const contents = await readFile(file);
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
      res.end(contents);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({
      server, url: `http://127.0.0.1:${server.address().port}/Tour-Skiing/`
    }));
  });
}
module.exports = serve;
if (require.main === module) serve(8080).then(({url}) => console.log(url));
