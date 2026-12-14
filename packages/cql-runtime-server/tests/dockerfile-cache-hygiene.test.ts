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
