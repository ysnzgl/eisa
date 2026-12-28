import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/media.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { htmlMedyaUrlOlustur } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("editor images use the API host, including multiple images and encoded paths", () => {
  const html = '<p>Katalog</p><img src="/api/media/website/2026/12/a.png" alt="A"><img width="40" src="/api/media/website/b%20c.png?a=1&amp;b=2">';
  assert.equal(
    htmlMedyaUrlOlustur("https://api.eisa.com.tr/", html),
    html.replaceAll('src="/api/media/', 'src="https://api.eisa.com.tr/api/media/'),
  );
});

test("links, absolute URLs, other paths and text are preserved", () => {
  const html = '<a href="/api/media/website/a.png">Katalog</a><img src="https://api.eisa.com.tr/api/media/website/a.png"><img src="/logo.png"><p>/api/media/website/a.png</p>';
  assert.equal(htmlMedyaUrlOlustur("https://api.eisa.com.tr", html), html);
});

test("empty content and same-origin media remain valid", () => {
  assert.equal(htmlMedyaUrlOlustur("https://api.eisa.com.tr", ""), "");
  const html = '<img src="/api/media/website/a.png">';
  assert.equal(htmlMedyaUrlOlustur("", html), html);
  assert.equal(htmlMedyaUrlOlustur("http://localhost:8000", html), '<img src="http://localhost:8000/api/media/website/a.png">');
});

test("media base is escaped before insertion into an HTML attribute", () => {
  assert.equal(
    htmlMedyaUrlOlustur('https://example.test/"<&>', '<img src="/api/media/website/a.png">'),
    '<img src="https://example.test/&quot;&lt;&amp;&gt;/api/media/website/a.png">',
  );
});
