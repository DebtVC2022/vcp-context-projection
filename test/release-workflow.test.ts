import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("release workflow publishes the inspected tarball for the exact version tag", () => {
  const workflow = readFileSync(".github/workflows/publish.yml", "utf8");

  assert.match(
    workflow,
    /RELEASE_TAG: \$\{\{ github\.event\.release\.tag_name \}\}/,
  );
  assert.match(
    workflow,
    /RELEASE_PRERELEASE: \$\{\{ github\.event\.release\.prerelease \}\}/,
  );
  assert.match(workflow, /npm pack --json --pack-destination \.release/);
  assert.match(workflow, /packed-import=ok/);
  assert.match(workflow, /optionalDependencies/);
  assert.match(workflow, /peerDependencies/);
  assert.match(workflow, /bundleDependencies/);
  assert.match(workflow, /bundledDependencies/);
  assert.match(workflow, /report\.bundled/);
  assert.match(
    workflow,
    /npm publish "\.release\/\$\{\{ steps\.pack\.outputs\.filename \}\}"/,
  );
  assert.doesNotMatch(workflow, /- run: npm publish\s*$/m);
});
