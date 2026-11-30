import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ update: vi.fn(), eq: vi.fn(), in: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: "test-owner" } } } }) },
  from: mocks.from,
} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { useBulkUpdateHabits } from "./use-tracker-data";

function setup() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(() => useBulkUpdateHabits(), { wrapper });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.from.mockReturnValue({ update: mocks.update });
  mocks.update.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockReturnValue({ in: mocks.in });
  mocks.in.mockResolvedValue({ error: null });
});
describe("saving selected routines", () => {
  it("saves all seven days to exactly the selected routines in one owner-scoped update", async () => {
    const { result } = setup();
    await act(async () => { await result.current.mutateAsync({ ids: ["routine-a", "routine-b"], patch: { days_of_week: [0, 1, 2, 3, 4, 5, 6] } }); });
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ days_of_week: [0, 1, 2, 3, 4, 5, 6] });
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "test-owner");
    expect(mocks.in).toHaveBeenCalledWith("id", ["routine-a", "routine-b"]);
  });
  it("does not save when no routines are selected", async () => {
    const { result } = setup();
    await act(async () => { await result.current.mutateAsync({ ids: [], patch: { archived: true } }); });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("rejects an empty weekday schedule rather than silently saving it", async () => {
    const { result } = setup();
    await act(async () => { await expect(result.current.mutateAsync({ ids: ["routine-a"], patch: { days_of_week: [] } })).rejects.toBeInstanceOf(Error); });
    expect(mocks.update).not.toHaveBeenCalled();
  });
});