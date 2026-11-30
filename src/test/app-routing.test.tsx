import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match protected routes without running their network-dependent auth guards.
// The public root can also be loaded without rendering or signing in.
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

    expect(matches.map((match) => match.routeId)).toEqual([rootRouteId, "/"]);
  });

  it("loads / without an authentication redirect or a not-found response", async () => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });

    await router.load();

    expect(router.state.location.pathname).toBe("/");
    expect(router.state.matches.at(-1)?.routeId).toBe("/");
    expect(router.state.matches.at(-1)?.status).toBe("success");
    expect(router.state.matches.map((match) => match.routeId)).toEqual([rootRouteId, "/"]);
  });
});
