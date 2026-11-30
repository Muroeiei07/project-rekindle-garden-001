import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import { todayInTz } from "@/lib/dates";
import { makeContext, type ScoringContext } from "@/lib/scoring";

export type Profile = Tables<"profiles">;
export type Category = Tables<"categories">;
export type Habit = Tables<"habits">;
export type HabitLog = Tables<"habit_logs">;
export type DailyNote = Tables<"daily_notes">;
export type Goal = Tables<"goals">;
export type GoalAchievement = Tables<"goal_achievements">;

export const qk = {
  profile: ["profile"] as const,
  categories: ["categories"] as const,
  habits: ["habits"] as const,
  logs: ["logs"] as const,
  notes: ["notes"] as const,
  goals: ["goals"] as const,
  achievements: ["achievements"] as const,
};

export async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error(tr("ยังไม่ได้เข้าสู่ระบบ"));
  return id;
}

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

/** Pages through every row so long histories are never cut at the 1000-row API limit. */
async function fetchAllRows<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const size = 1000;
  const out: T[] = [];
  for (let page = 0; ; page++) {
    const { data, error } = await build(page * size, page * size + size - 1);
    fail(error);
    out.push(...(data ?? []));
    if (!data || data.length < size) break;
  }
  return out;
}

export const profileQuery = queryOptions({
  queryKey: qk.profile,
  queryFn: async (): Promise<Profile> => {
    const uid = await currentUserId();
    const { data, error } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
    fail(error);
    if (data) return data;
    const { data: created, error: e2 } = await supabase.from("profiles").insert({ id: uid }).select("*").single();
    fail(e2);
    return created!;
  },
});

export const categoriesQuery = queryOptions({
  queryKey: qk.categories,
  queryFn: async (): Promise<Category[]> => {
    const { data, error } = await supabase.from("categories").select("*").order("sort_order").order("created_at");
    fail(error);
    return data ?? [];
  },
});

export const habitsQuery = queryOptions({
  queryKey: qk.habits,
  queryFn: async (): Promise<Habit[]> => {
    const { data, error } = await supabase.from("habits").select("*").order("sort_order").order("created_at");
    fail(error);
    return data ?? [];
  },
});

export const logsQuery = queryOptions({
  queryKey: qk.logs,
  queryFn: () =>
    fetchAllRows<HabitLog>((from, to) =>
      supabase.from("habit_logs").select("*").order("log_date").order("id").range(from, to),
    ),
});

export const notesQuery = queryOptions({
  queryKey: qk.notes,
  queryFn: () =>
    fetchAllRows<DailyNote>((from, to) =>
      supabase.from("daily_notes").select("*").order("note_date").range(from, to),
    ),
});

export const goalsQuery = queryOptions({
  queryKey: qk.goals,
  queryFn: async (): Promise<Goal[]> => {
    const { data, error } = await supabase.from("goals").select("*").order("created_at");
    fail(error);
    return data ?? [];
  },
});

export const achievementsQuery = queryOptions({
  queryKey: qk.achievements,
  queryFn: async (): Promise<GoalAchievement[]> => {
    const { data, error } = await supabase
      .from("goal_achievements")
      .select("*")
      .order("achieved_at", { ascending: false });
    fail(error);
    return data ?? [];
  },
});

export const useProfile = () => useQuery(profileQuery);
export const useCategories = () => useQuery(categoriesQuery);
export const useHabits = () => useQuery(habitsQuery);
export const useLogs = () => useQuery(logsQuery);
export const useNotes = () => useQuery(notesQuery);
export const useGoals = () => useQuery(goalsQuery);
export const useAchievements = () => useQuery(achievementsQuery);

export interface TrackerData {
  profile: Profile;
  categories: Category[];
  habits: Habit[];
  logs: HabitLog[];
  ctx: ScoringContext;
  today: string;
  threshold: number;
  weekStartsOn: 0 | 1;
}

/** Core data every analytics page needs, plus a memoised scoring context. */
export function useTrackerData() {
  const p = useProfile();
  const c = useCategories();
  const h = useHabits();
  const l = useLogs();
  const isLoading = p.isLoading || c.isLoading || h.isLoading || l.isLoading;
  const error = p.error || c.error || h.error || l.error;
  const data = useMemo<TrackerData | null>(() => {
    if (!p.data || !c.data || !h.data || !l.data) return null;
    const habits = h.data.map((x) => ({ ...x, target: Number(x.target), weight: Number(x.weight) }));
    const categories = c.data.map((x) => ({ ...x, weight: Number(x.weight) }));
    const logs = l.data.map((x) => ({ ...x, value: Number(x.value), score: Number(x.score) }));
    return {
      profile: p.data,
      categories,
      habits,
      logs,
      ctx: makeContext(habits, categories, logs),
      today: todayInTz(p.data.timezone),
      threshold: Number(p.data.success_threshold),
      weekStartsOn: (p.data.week_starts_on === 0 ? 0 : 1) as 0 | 1,
    };
  }, [p.data, c.data, h.data, l.data, getLanguage()]);
  const refetch = () => {
    p.refetch();
    c.refetch();
    h.refetch();
    l.refetch();
  };
  return { data, isLoading, error: error as Error | null, refetch };
}

/* ---------------------------- Mutations ---------------------------- */

export function useSaveLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { habit_id: string; log_date: string; value: number; note?: string | null }) => {
      const user_id = await currentUserId();
      const { data, error } = await supabase
        .from("habit_logs")
        .upsert({ ...input, user_id }, { onConflict: "habit_id,log_date" })
        .select("*")
        .single();
      fail(error);
      return data!;
    },
    onSuccess: (row) => {
      qc.setQueryData<HabitLog[]>(qk.logs, (old) => {
        const rest = (old ?? []).filter((l) => !(l.habit_id === row.habit_id && l.log_date === row.log_date));
        return [...rest, row].sort((a, b) => (a.log_date < b.log_date ? -1 : 1));
      });
    },
    onError: (e: Error) => toast.error(tr("บันทึกไม่สำเร็จ"), { description: e.message }),
  });
}

export function useDeleteLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { habit_id: string; log_date: string }) => {
      const { error } = await supabase
        .from("habit_logs")
        .delete()
        .eq("habit_id", input.habit_id)
        .eq("log_date", input.log_date);
      fail(error);
      return input;
    },
    onSuccess: (input) => {
      qc.setQueryData<HabitLog[]>(qk.logs, (old) =>
        (old ?? []).filter((l) => !(l.habit_id === input.habit_id && l.log_date === input.log_date)),
      );
    },
    onError: (e: Error) => toast.error(tr("ลบไม่สำเร็จ"), { description: e.message }),
  });
}

export function useSaveNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { note_date: string; note: string }) => {
      const user_id = await currentUserId();
      if (!input.note.trim()) {
        const { error } = await supabase.from("daily_notes").delete().eq("user_id", user_id).eq("note_date", input.note_date);
        fail(error);
        return null;
      }
      const { data, error } = await supabase
        .from("daily_notes")
        .upsert({ ...input, user_id }, { onConflict: "user_id,note_date" })
        .select("*")
        .single();
      fail(error);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notes }),
    onError: (e: Error) => toast.error(tr("บันทึกหมายเหตุไม่สำเร็จ"), { description: e.message }),
  });
}

export function useSaveHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id?: string } & Omit<TablesInsert<"habits">, "user_id">) => {
      const user_id = await currentUserId();
      if (input.id) {
        const { id, ...rest } = input;
        const { error } = await supabase.from("habits").update(rest as TablesUpdate<"habits">).eq("id", id);
        fail(error);
      } else {
        const { error } = await supabase.from("habits").insert({ ...input, user_id });
        fail(error);
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.habits }),
    onError: (e: Error) => toast.error(tr("บันทึกกิจวัตรไม่สำเร็จ"), { description: e.message }),
  });
}

export function useDeleteHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("habits").delete().eq("id", id);
      fail(error);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.habits });
      qc.invalidateQueries({ queryKey: qk.logs });
      qc.invalidateQueries({ queryKey: qk.goals });
    },
    onError: (e: Error) => toast.error(tr("ลบกิจวัตรไม่สำเร็จ"), { description: e.message }),
  });
}

export function useReorderHabits() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ordered: { id: string; sort_order: number }[]) => {
      for (const o of ordered) {
        const { error } = await supabase.from("habits").update({ sort_order: o.sort_order }).eq("id", o.id);
        fail(error);
      }
    },
    onMutate: (ordered) => {
      qc.setQueryData<Habit[]>(qk.habits, (old) => {
        const map = new Map(ordered.map((o) => [o.id, o.sort_order]));
        return (old ?? [])
          .map((h) => (map.has(h.id) ? { ...h, sort_order: map.get(h.id)! } : h))
          .sort((a, b) => a.sort_order - b.sort_order);
      });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.habits }),
    onError: (e: Error) => toast.error(tr("จัดลำดับไม่สำเร็จ"), { description: e.message }),
  });
}

export function useSaveCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id?: string; name: string; color: string; weight: number; sort_order?: number }) => {
      const user_id = await currentUserId();
      if (input.id) {
        const { id, ...rest } = input;
        const { error } = await supabase.from("categories").update(rest).eq("id", id);
        fail(error);
      } else {
        const { error } = await supabase.from("categories").insert({ ...input, user_id });
        fail(error);
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.categories }),
    onError: (e: Error) => toast.error(tr("บันทึกหมวดหมู่ไม่สำเร็จ"), { description: e.message }),
  });
}

export function useDeleteCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("categories").delete().eq("id", id);
      if (error) throw new Error(error.message.includes("foreign key") ? tr("ยังมีกิจวัตรอยู่ในหมวดนี้ ย้ายกิจวัตรออกก่อน") : error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.categories }),
    onError: (e: Error) => toast.error(tr("ลบหมวดหมู่ไม่สำเร็จ"), { description: e.message }),
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: TablesUpdate<"profiles">) => {
      const uid = await currentUserId();
      const { error } = await supabase.from("profiles").update(input).eq("id", uid);
      fail(error);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.profile });
      toast.success(tr("บันทึกการตั้งค่าแล้ว"));
    },
    onError: (e: Error) => toast.error(tr("บันทึกไม่สำเร็จ"), { description: e.message }),
  });
}

export function useSaveGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id?: string; title: string; period: Goal["period"]; target_percent: number; habit_id: string | null; active?: boolean }) => {
      const user_id = await currentUserId();
      if (input.id) {
        const { id, ...rest } = input;
        const { error } = await supabase.from("goals").update(rest).eq("id", id);
        fail(error);
      } else {
        const { error } = await supabase.from("goals").insert({ ...input, user_id });
        fail(error);
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.goals }),
    onError: (e: Error) => toast.error(tr("บันทึกเป้าหมายไม่สำเร็จ"), { description: e.message }),
  });
}

export function useDeleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("goals").delete().eq("id", id);
      fail(error);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.goals });
      qc.invalidateQueries({ queryKey: qk.achievements });
    },
    onError: (e: Error) => toast.error(tr("ลบเป้าหมายไม่สำเร็จ"), { description: e.message }),
  });
}

/** Records completed goal periods; existing rows for the same period are left untouched. */
export function useRecordAchievements() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rows: { goal_id: string; period_start: string; period_end: string; score: number }[]) => {
      if (rows.length === 0) return;
      const user_id = await currentUserId();
      const { error } = await supabase
        .from("goal_achievements")
        .upsert(rows.map((r) => ({ ...r, user_id })), { onConflict: "goal_id,period_start", ignoreDuplicates: true });
      fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.achievements }),
  });
}

/** Bulk upsert of historical logs (backup import). One row per habit per day. */
export function useImportLogs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rows: { habit_id: string; log_date: string; value: number; note: string | null }[]) => {
      const user_id = await currentUserId();
      for (let i = 0; i < rows.length; i += 500) {
        const chunk = rows.slice(i, i + 500).map((r) => ({ ...r, user_id }));
        const { error } = await supabase.from("habit_logs").upsert(chunk, { onConflict: "habit_id,log_date" });
        fail(error);
      }
      return rows.length;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.logs }),
    onError: (e: Error) => toast.error(tr("นำเข้าไม่สำเร็จ"), { description: e.message }),
  });
}

/** Applies schedule/category/archive changes to selected routines in one RLS-scoped update. */
export function useBulkUpdateHabits() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ ids, patch }: { ids: string[]; patch: Pick<TablesUpdate<"habits">, "days_of_week" | "category_id" | "archived"> }) => {
      if (!ids.length || !Object.keys(patch).length) return;
      if (patch.days_of_week && (patch.days_of_week.length === 0 || patch.days_of_week.some((day) => !Number.isInteger(day) || day < 0 || day > 6))) throw new Error(tr("เลือกอย่างน้อย 1 วัน"));
      const userId = await currentUserId();
      const { error } = await supabase.from("habits").update(patch).eq("user_id", userId).in("id", ids);
      fail(error);
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: qk.habits }); toast.success(tr("บันทึกกิจวัตรที่เลือกแล้ว")); },
    onError: (error: Error) => toast.error(tr("บันทึกกิจวัตรไม่สำเร็จ"), { description: error.message }),
  });
}
