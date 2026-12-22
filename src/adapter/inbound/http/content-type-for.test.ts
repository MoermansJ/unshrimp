import { test } from "node:test";
import assert from "node:assert/strict";
import { contentTypeFor } from "./content-type-for.ts";

test("maps known extensions to their content type", () => {
  assert.equal(contentTypeFor("index.html"), "text/html; charset=utf-8");
  assert.equal(contentTypeFor("assets/app-abc123.js"), "text/javascript; charset=utf-8");
  assert.equal(contentTypeFor("assets/app-abc123.css"), "text/css; charset=utf-8");
  assert.equal(contentTypeFor("favicon.svg"), "image/svg+xml");
});

test("falls back to a generic binary content type for an unknown extension", () => {
  assert.equal(contentTypeFor("data.bin"), "application/octet-stream");
  assert.equal(contentTypeFor("no-extension"), "application/octet-stream");
});
