import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { withoutOverridden } from "./set-cookies.ts";

test("withoutOverridden() drops a cookie the handler sets", () => {
  const result = withoutOverridden(
    ["session=a; Path=/", "progress=b; Path=/"],
    ["session=c; Path=/"],
  );
  assertEquals(result, ["progress=b; Path=/"]);
});

test("withoutOverridden() drops a cookie the handler clears", () => {
  const result = withoutOverridden(
    ["user_id=u; Path=/"],
    ["user_id=; Path=/; Max-Age=0"],
  );
  assertEquals(result, []);
});

test("withoutOverridden() keeps everything when the handler sets none", () => {
  const result = withoutOverridden(["session=a; Path=/"], []);
  assertEquals(result, ["session=a; Path=/"]);
});
