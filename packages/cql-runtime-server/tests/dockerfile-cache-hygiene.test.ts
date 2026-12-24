import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const dockerfilePath = path.resolve(import.meta.dirname, "..", "Dockerfile");

test("cql-runtime-server Dockerfile uses BuildKit syntax, npm cache mounts, and manifests-first ordering", () => {
  const text = fs.readFileSync(dockerfilePath, "utf8");
  const lines = text.split(/\r?\n/);
  assert.equal(lines[0]?.trim(), "# syntax=docker/dockerfile:1.7");

  assert.match(text, /--mount=type=cache,target=\/root\/\.npm,id=cql-oqlts-npm-arm64/);
  assert.match(text, /--mount=type=cache,target=\/root\/\.npm,id=cql-runtime-npm-arm64/);

  const idxPkg = text.indexOf("COPY vendor/oqlts/package.json");
  const idxOqltsCi = text.indexOf("npm ci --ignore-scripts");
  const idxRuntimePkg = text.indexOf("COPY packages/cql-runtime-server/package.json");
  const idxRuntimeInstall = text.indexOf("npm --prefix /app/packages/cql-runtime-server install");
  const idxVendorSrc = text.indexOf("COPY vendor/oqlts /app/vendor/oqlts");
  const idxRuntimeSrc = text.indexOf("COPY packages/cql-runtime-server/src");

  assert.ok(idxPkg >= 0 && idxOqltsCi > idxPkg);
  assert.ok(idxRuntimePkg > idxOqltsCi && idxRuntimeInstall > idxRuntimePkg);
  assert.ok(idxVendorSrc > idxRuntimeInstall && idxRuntimeSrc > idxVendorSrc);
});

test("cql-runtime-server Dockerfile compiles to JS in a multi-stage build without runtime tsx/esbuild", () => {
  const text = fs.readFileSync(dockerfilePath, "utf8");
  const fromMatches = text.match(/^FROM\s+node:22-alpine@/gm) ?? [];
  assert.equal(fromMatches.length, 2, "expected builder and runtime stages");
  assert.match(text, /AS builder/);
  assert.match(text, /--external:@semcod\/oqlts/);
  assert.match(text, /--outfile=packages\/cql-runtime-server\/dist\/server\.mjs/);
  assert.match(text, /COPY --from=builder \/app\/vendor\/oqlts\/package\.json/);
  assert.match(text, /COPY --from=builder \/app\/vendor\/oqlts\/dist/);
  assert.match(text, /COPY --from=builder \/app\/packages\/cql-runtime-server\/dist\/server\.mjs/);
  assert.match(text, /^CMD \["node", "dist\/server\.mjs"\]$/m);
  assert.doesNotMatch(text, /^CMD \["npm", "start"\]$/m);
});
