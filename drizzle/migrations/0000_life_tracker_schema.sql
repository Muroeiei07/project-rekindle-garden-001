-- Enums
CREATE TYPE public.tracking_type AS ENUM ('checkbox','percentage','number','duration','count');
CREATE TYPE public.goal_direction AS ENUM ('at_least','at_most');
CREATE TYPE public.goal_period AS ENUM ('daily','weekly','monthly','yearly');

-- updated_at helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  timezone text NOT NULL DEFAULT 'Asia/Bangkok',
  success_threshold numeric NOT NULL DEFAULT 70 CHECK (success_threshold BETWEEN 1 AND 100),
  week_starts_on smallint NOT NULL DEFAULT 1 CHECK (week_starts_on IN (0,1)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TRIGGER profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Categories
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'green',
  weight numeric NOT NULL DEFAULT 25 CHECK (weight >= 0),
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX categories_user_idx ON public.categories(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own categories" ON public.categories FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Habits
CREATE TABLE public.habits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name text NOT NULL,
  icon text NOT NULL DEFAULT 'circle-check',
  color text NOT NULL DEFAULT 'green',
  tracking_type public.tracking_type NOT NULL DEFAULT 'checkbox',
  target numeric NOT NULL DEFAULT 1 CHECK (target > 0),
  unit text,
  direction public.goal_direction NOT NULL DEFAULT 'at_least',
  weight numeric NOT NULL DEFAULT 1 CHECK (weight > 0),
  days_of_week smallint[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}',
  reminder_time time,
  sort_order int NOT NULL DEFAULT 0,
  archived boolean NOT NULL DEFAULT false,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX habits_user_idx ON public.habits(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habits TO authenticated;
GRANT ALL ON public.habits TO service_role;
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own habits" ON public.habits FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER habits_updated BEFORE UPDATE ON public.habits FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Habit logs (one row per habit per day prevents double counting)
CREATE TABLE public.habit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  habit_id uuid NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  value numeric NOT NULL CHECK (value >= 0),
  score numeric NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 100),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (habit_id, log_date)
);
CREATE INDEX habit_logs_user_date_idx ON public.habit_logs(user_id, log_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habit_logs TO authenticated;
GRANT ALL ON public.habit_logs TO service_role;
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own logs" ON public.habit_logs FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER habit_logs_updated BEFORE UPDATE ON public.habit_logs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Score is always computed by the database from the habit's target
CREATE OR REPLACE FUNCTION public.compute_log_score()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE h public.habits%ROWTYPE; s numeric;
BEGIN
  SELECT * INTO h FROM public.habits WHERE id = NEW.habit_id;
  IF h.id IS NULL OR h.user_id <> NEW.user_id THEN
    RAISE EXCEPTION 'habit not found';
  END IF;
  IF h.tracking_type = 'checkbox' THEN
    s := CASE WHEN NEW.value >= 1 THEN 100 ELSE 0 END;
  ELSIF h.direction = 'at_most' THEN
    IF NEW.value <= h.target THEN s := 100;
    ELSE s := GREATEST(0, h.target / NEW.value * 100); END IF;
  ELSE
    s := LEAST(100, GREATEST(0, NEW.value / h.target * 100));
  END IF;
  NEW.score := round(s, 2);
  RETURN NEW;
END; $$;
CREATE TRIGGER habit_logs_score BEFORE INSERT OR UPDATE ON public.habit_logs FOR EACH ROW EXECUTE FUNCTION public.compute_log_score();

-- Daily notes
CREATE TABLE public.daily_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  note_date date NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, note_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_notes TO authenticated;
GRANT ALL ON public.daily_notes TO service_role;
ALTER TABLE public.daily_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own notes" ON public.daily_notes FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER daily_notes_updated BEFORE UPDATE ON public.daily_notes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Goals
CREATE TABLE public.goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  period public.goal_period NOT NULL DEFAULT 'monthly',
  target_percent numeric NOT NULL DEFAULT 80 CHECK (target_percent BETWEEN 1 AND 100),
  habit_id uuid REFERENCES public.habits(id) ON DELETE CASCADE,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.goals TO authenticated;
GRANT ALL ON public.goals TO service_role;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own goals" ON public.goals FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER goals_updated BEFORE UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.goal_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  goal_id uuid NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  score numeric NOT NULL,
  achieved_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (goal_id, period_start)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.goal_achievements TO authenticated;
GRANT ALL ON public.goal_achievements TO service_role;
ALTER TABLE public.goal_achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own achievements" ON public.goal_achievements FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- New user: profile + default categories + 9 starter habits
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c_health uuid; c_learn uuid; c_work uuid; c_rest uuid;
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (NEW.id,
          COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
          NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.categories (user_id, name, color, weight, sort_order) VALUES (NEW.id, 'สุขภาพ', 'green', 30, 0) RETURNING id INTO c_health;
  INSERT INTO public.categories (user_id, name, color, weight, sort_order) VALUES (NEW.id, 'การเรียนรู้', 'blue', 25, 1) RETURNING id INTO c_learn;
  INSERT INTO public.categories (user_id, name, color, weight, sort_order) VALUES (NEW.id, 'การทำงาน', 'amber', 25, 2) RETURNING id INTO c_work;
  INSERT INTO public.categories (user_id, name, color, weight, sort_order) VALUES (NEW.id, 'การพักผ่อน', 'violet', 20, 3) RETURNING id INTO c_rest;

  INSERT INTO public.habits (user_id, category_id, name, icon, color, tracking_type, target, unit, direction, reminder_time, sort_order) VALUES
    (NEW.id, c_health, 'ตื่นนอน 06:00 น.', 'sunrise', 'amber', 'checkbox', 1, NULL, 'at_least', '06:00', 0),
    (NEW.id, c_health, 'ออกกำลังกาย', 'dumbbell', 'green', 'duration', 30, 'นาที', 'at_least', '07:00', 1),
    (NEW.id, c_learn, 'อ่านหนังสือ', 'book-open', 'blue', 'number', 20, 'หน้า', 'at_least', NULL, 2),
    (NEW.id, c_health, 'ดื่มน้ำ', 'droplets', 'sky', 'number', 2, 'ลิตร', 'at_least', NULL, 3),
    (NEW.id, c_learn, 'เรียนรู้สิ่งใหม่', 'lightbulb', 'amber', 'duration', 30, 'นาที', 'at_least', NULL, 4),
    (NEW.id, c_learn, 'ฝึกภาษา', 'languages', 'violet', 'duration', 20, 'นาที', 'at_least', NULL, 5),
    (NEW.id, c_work, 'ทำงานหรือเรียนตามเป้าหมาย', 'briefcase', 'slate', 'percentage', 100, '%', 'at_least', NULL, 6),
    (NEW.id, c_rest, 'ลดการเล่นโทรศัพท์', 'smartphone', 'rose', 'duration', 120, 'นาที', 'at_most', NULL, 7),
    (NEW.id, c_rest, 'นอนก่อน 23:00 น.', 'moon', 'violet', 'checkbox', 1, NULL, 'at_least', '22:30', 8);
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();