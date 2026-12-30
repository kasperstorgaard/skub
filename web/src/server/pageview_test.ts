import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getPageviewProperties,
  shouldCountPageview,
} from "@/server/pageview.ts";

test("shouldCountPageview() counts a page render", () => {
  const request = new Request("https://skub.app/highscore");

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, true);
});

test("shouldCountPageview() counts a navigation", () => {
  const request = new Request("https://skub.app/", {
    headers: { "sec-fetch-mode": "navigate" },
  });

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, true);
});

test("shouldCountPageview() skips a page loaded ahead", () => {
  const request = new Request("https://skub.app/puzzles", {
    headers: { "x-ahead": "1" },
  });

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips a page fetched by script", () => {
  const request = new Request("https://skub.app/", {
    headers: { "sec-fetch-mode": "cors" },
  });

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips a browser prefetch", () => {
  const request = new Request("https://skub.app/puzzles", {
    headers: { "sec-purpose": "prefetch" },
  });

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips Home's stored copy", () => {
  const request = new Request("https://skub.app/?offline");

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips the stored offline page", () => {
  const request = new Request("https://skub.app/offline");

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips the stored offline puzzle page", () => {
  const request = new Request("https://skub.app/puzzles/offline");

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips the switch check", () => {
  const request = new Request("https://skub.app/switch-check");

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips an authoring page", () => {
  const request = new Request("https://skub.app/candidates/some-slug");

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips a page that is not a GET", () => {
  const request = new Request("https://skub.app/puzzles/new", {
    method: "POST",
  });

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips an error page", () => {
  const request = new Request("https://skub.app/nowhere");

  const result = shouldCountPageview(request, {
    status: 404,
    headers: new Headers({ "content-type": "text/html" }),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips a redirect", () => {
  const request = new Request("https://skub.app/puzzles/new");

  const result = shouldCountPageview(request, {
    status: 303,
    headers: new Headers(),
  });

  assertEquals(result, false);
});

test("shouldCountPageview() skips an answer that is not HTML", () => {
  const request = new Request("https://skub.app/api/puzzles");

  const result = shouldCountPageview(request, {
    status: 200,
    headers: new Headers({ "content-type": "application/json" }),
  });

  assertEquals(result, false);
});

test("getPageviewProperties() reads the page from the URL", () => {
  const request = new Request("https://skub.app/highscore?week=3");

  const result = getPageviewProperties(request);

  assertEquals(result, {
    $current_url: "https://skub.app/highscore?week=3",
    $host: "skub.app",
    $pathname: "/highscore",
    $referrer: "$direct",
    $referring_domain: "$direct",
  });
});

test("getPageviewProperties() reads where the visit came from", () => {
  const request = new Request("https://skub.app/", {
    headers: { referer: "https://www.google.com/search?q=skub" },
  });

  const result = getPageviewProperties(request);

  assertEquals(result.$referring_domain, "www.google.com");
});

test("getPageviewProperties() keeps the referrer as sent", () => {
  const request = new Request("https://skub.app/", {
    headers: { referer: "https://www.google.com/" },
  });

  const result = getPageviewProperties(request);

  assertEquals(result.$referrer, "https://www.google.com/");
});

test("getPageviewProperties() falls back to direct on an unreadable referrer", () => {
  const request = new Request("https://skub.app/", {
    headers: { referer: "not a url" },
  });

  const result = getPageviewProperties(request);

  assertEquals(result.$referring_domain, "$direct");
});

test("getPageviewProperties() carries the user agent", () => {
  const request = new Request("https://skub.app/", {
    headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64)" },
  });

  const result = getPageviewProperties(request);

  assertEquals(result.$raw_user_agent, "Mozilla/5.0 (X11; Linux x86_64)");
});

test("getPageviewProperties() carries utm_source from the URL", () => {
  const request = new Request("https://skub.app/?utm_source=news");

  const result = getPageviewProperties(request);

  assertEquals(result.utm_source, "news");
});

test("getPageviewProperties() carries utm_medium from the URL", () => {
  const request = new Request("https://skub.app/?utm_medium=email");

  const result = getPageviewProperties(request);

  assertEquals(result.utm_medium, "email");
});

test("getPageviewProperties() carries utm_campaign from the URL", () => {
  const request = new Request("https://skub.app/?utm_campaign=launch");

  const result = getPageviewProperties(request);

  assertEquals(result.utm_campaign, "launch");
});
