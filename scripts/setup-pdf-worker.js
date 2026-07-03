const fs = require('fs');
const path = require('path');

const publicDir = path.resolve(process.cwd(), 'public');
const src = path.resolve(process.cwd(), 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs');

fs.mkdirSync(publicDir, { recursive: true });
fs.copyFileSync(src, path.join(publicDir, 'pdf.worker.min.mjs'));
console.log('[setup-pdf-worker] pdf.worker.min.mjs copied to /public');
