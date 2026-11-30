import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it.each([
    ["/auth", "/auth"],
    ["/dashboard", "/_authenticated/dashboard"],
    ["/tracker", "/_authenticated/tracker"],
    ["/calendar", "/_authenticated/calendar"],
    ["/statistics", "/_authenticated/statistics"],
    ["/report", "/_authenticated/report"],
    ["/yearly", "/_authenticated/yearly"],
    ["/goals", "/_authenticated/goals"],
    ["/habits", "/_authenticated/habits"],
    ["/settings", "/_authenticated/settings"],
  ])("matches direct requests to %s at the domain root", (path, routeId) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes(path).at(-1)?.routeId).toBe(routeId);
    expect(router.matchRoutes(`${path}/`).at(-1)?.routeId).toBe(routeId);
  });

  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
