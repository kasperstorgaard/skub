import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { isImportAuthorized } from "./import-auth.ts";

test("the import secret opens the import", () => {
  const request = new Request("https://skub.app/api/import", {
    headers: { "x-import-secret": "s3cret" },
  });

  const result = isImportAuthorized("s3cret", request);

  assertEquals(result, true);
});

test("a wrong secret of another length is refused", () => {
  const request = new Request("https://skub.app/api/import", {
    headers: { "x-import-secret": "s" },
  });

  const result = isImportAuthorized("s3cret", request);

  assertEquals(result, false);
});

test("an unset secret refuses a request without one", () => {
  const request = new Request("https://skub.app/api/import");

  const result = isImportAuthorized(undefined, request);

  assertEquals(result, false);
});
