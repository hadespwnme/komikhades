import assert from "node:assert/strict";
import {
  nextSyncDelay,
  shouldAdvancePosition,
  shouldNavigateToNext,
  shouldTriggerInfinity,
} from "../src/lib/reading-progress-sync.ts";

const chapters = ["chapter-1", "chapter-2"];
const current = { chapterSlug: "chapter-1", page: 4 };

assert.equal(
  shouldAdvancePosition({ chapterSlug: "chapter-1", page: 3 }, current, chapters),
  false
);
assert.equal(
  shouldAdvancePosition({ chapterSlug: "chapter-2", page: 0 }, current, chapters),
  true
);
assert.equal(nextSyncDelay(0, 1000), 0);
assert.equal(nextSyncDelay(1000, 2500), 1500);
assert.equal(shouldNavigateToNext(1, true), true);
assert.equal(shouldNavigateToNext(1, false), false);
assert.equal(shouldTriggerInfinity(false, false), false);
assert.equal(shouldTriggerInfinity(false, true), false);
assert.equal(shouldTriggerInfinity(true, false), false);
assert.equal(shouldTriggerInfinity(true, true), true);

console.log("reading progress sync checks passed");
