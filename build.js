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

/* Body-only variant for hosts that supply their own document shell. */
const title = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "";
const fragment =
  "<title>" + title + "</title>\n" +
  html.slice(html.indexOf("<style>"), html.indexOf("</head>")) +
  html.slice(html.indexOf("<body>") + "<body>".length, html.indexOf("</body>"));
const outFrag = path.join(root, "dist", "cfa-l1-mindmap.fragment.html");
fs.writeFileSync(outFrag, fragment);

[out, outFrag].forEach(function (f) {
  console.log(
    "wrote " + path.relative(root, f) + "  (" +
    (fs.statSync(f).size / 1024).toFixed(0) + " KB)"
  );
});
