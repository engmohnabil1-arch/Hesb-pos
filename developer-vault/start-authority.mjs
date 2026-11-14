#!/usr/bin/env node
/**
 * Local-only launcher for the Private Developer License Authority Console.
 * Serves developer-vault/Hesba-Private-Authority.html strictly on 127.0.0.1:4545
 * so Firebase Auth (Google Sign-In) & Firestore Cloud Publishing work alongside offline mode.
 */

import http from 'http';
import fs from 'fs';
import path from 'path';

const PORT = 4545;
const htmlPath = path.resolve(process.cwd(), 'developer-vault', 'Hesba-Private-Authority.html');

const server = http.createServer((req, res) => {
  if (!fs.existsSync(htmlPath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Run: node developer-vault/build-authority-html.mjs first');
    return;
  }
  const html = fs.readFileSync(htmlPath, 'utf8');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Hesba Private License Authority Console running at: http://127.0.0.1:${PORT}/`);
});
