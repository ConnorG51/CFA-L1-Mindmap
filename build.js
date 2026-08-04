#!/usr/bin/env node
/*
 * Inlines the stylesheet and scripts into one self-contained HTML file
 * that can be emailed, dropped on a static host, or opened offline.
 *
 *   node build.js  ->  dist/cfa-l1-mindmap.html
 */
const fs = require("fs");
const path = require("path");

const root = __dirname;
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

let html = read("index.html");

html = html.replace(
  /<link rel="stylesheet" href="assets\/styles\.css">/,
  "<style>\n" + read("assets/styles.css") + "\n</style>"
);

html = html.replace(
  /<script src="assets\/data\.js"><\/script>\s*<script src="assets\/app\.js"><\/script>/,
  "<script>\n" + read("assets/data.js") + "\n</script>\n<script>\n" +
    read("assets/app.js") + "\n</script>"
);

fs.mkdirSync(path.join(root, "dist"), { recursive: true });
const out = path.join(root, "dist", "cfa-l1-mindmap.html");
fs.writeFileSync(out, html);

console.log(
  "wrote " + path.relative(root, out) +
  "  (" + (Buffer.byteLength(html) / 1024).toFixed(0) + " KB)"
);
