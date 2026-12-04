const http = require('http'), fs = require('fs'), path = require('path');
const root = __dirname;
const types = { '.html': 'text/html;charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' };
http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(root, u);
  if (!fp.startsWith(root)) { r.writeHead(403); return r.end(); }
  fs.readFile(fp, (e, d) => {
    if (e) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': types[path.extname(fp)] || 'application/octet-stream' });
    r.end(d);
  });
}).listen(5191, () => console.log('http://localhost:5191'));
