export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      categories: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          sort_order: number
          user_id: string
          weight: number
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          user_id: string
          weight?: number
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          user_id?: string
          weight?: number
        }
        Relationships: []
      }
      daily_notes: {
        Row: {
          created_at: string
          id: string
          note: string
          note_date: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string
          note_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          note_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      goal_achievements: {
        Row: {
          achieved_at: string
          goal_id: string
          id: string
          period_end: string
          period_start: string
          score: number
          user_id: string
        }
        Insert: {
          achieved_at?: string
          goal_id: string
          id?: string
          period_end: string
          period_start: string
          score: number
          user_id: string
        }
        Update: {
          achieved_at?: string
          goal_id?: string
          id?: string
          period_end?: string
          period_start?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_achievements_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          active: boolean
          created_at: string
          habit_id: string | null
          id: string
          period: Database["public"]["Enums"]["goal_period"]
          target_percent: number
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          habit_id?: string | null
          id?: string
          period?: Database["public"]["Enums"]["goal_period"]
          target_percent?: number
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          habit_id?: string | null
          id?: string
          period?: Database["public"]["Enums"]["goal_period"]
          target_percent?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_logs: {
        Row: {
          created_at: string
          habit_id: string
          id: string
          log_date: string
          note: string | null
          score: number
          updated_at: string
          user_id: string
          value: number
        }
        Insert: {
          created_at?: string
          habit_id: string
          id?: string
          log_date: string
          note?: string | null
          score?: number
          updated_at?: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          habit_id?: string
          id?: string
          log_date?: string
          note?: string | null
          score?: number
          updated_at?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          archived: boolean
          category_id: string
          color: string
          created_at: string
          days_of_week: number[]
          direction: Database["public"]["Enums"]["goal_direction"]
          icon: string
          id: string
          name: string
          reminder_time: string | null
          sort_order: number
          start_date: string
          target: number
          tracking_type: Database["public"]["Enums"]["tracking_type"]
          unit: string | null
          updated_at: string
          user_id: string
          weight: number
        }
        Insert: {
          archived?: boolean
          category_id: string
          color?: string
          created_at?: string
          days_of_week?: number[]
          direction?: Database["public"]["Enums"]["goal_direction"]
          icon?: string
          id?: string
          name: string
          reminder_time?: string | null
          sort_order?: number
          start_date?: string
          target?: number
          tracking_type?: Database["public"]["Enums"]["tracking_type"]
          unit?: string | null
          updated_at?: string
          user_id: string
          weight?: number
        }
        Update: {
          archived?: boolean
          category_id?: string
          color?: string
          created_at?: string
          days_of_week?: number[]
          direction?: Database["public"]["Enums"]["goal_direction"]
          icon?: string
          id?: string
          name?: string
          reminder_time?: string | null
          sort_order?: number
          start_date?: string
          target?: number
          tracking_type?: Database["public"]["Enums"]["tracking_type"]
          unit?: string | null
          updated_at?: string
          user_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "habits_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_users: {
        Row: {
          avatar_url: string | null
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          display_name: string | null
          email: string
          legacy_id: string
          success_threshold: number | null
          timezone: string | null
          week_starts_on: number | null
        }
        Insert: {
          avatar_url?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          display_name?: string | null
          email: string
          legacy_id: string
          success_threshold?: number | null
          timezone?: string | null
          week_starts_on?: number | null
        }
        Update: {
          avatar_url?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          display_name?: string | null
          email?: string
          legacy_id?: string
          success_threshold?: number | null
          timezone?: string | null
          week_starts_on?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          success_threshold: number
          timezone: string
          updated_at: string
          week_starts_on: number
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          success_threshold?: number
          timezone?: string
          updated_at?: string
          week_starts_on?: number
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          success_threshold?: number
          timezone?: string
          updated_at?: string
          week_starts_on?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_legacy_user: {
        Args: { _email: string; _new_id: string }
        Returns: boolean
      }
      seed_starter_data: { Args: { _uid: string }; Returns: undefined }
    }
    Enums: {
      goal_direction: "at_least" | "at_most"
      goal_period: "daily" | "weekly" | "monthly" | "yearly"
      tracking_type: "checkbox" | "percentage" | "number" | "duration" | "count"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      goal_direction: ["at_least", "at_most"],
      goal_period: ["daily", "weekly", "monthly", "yearly"],
      tracking_type: ["checkbox", "percentage", "number", "duration", "count"],
    },
  },
} as const
