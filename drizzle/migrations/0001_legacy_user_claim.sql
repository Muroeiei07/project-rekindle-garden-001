-- Imported accounts from the previous app. Rows here are written only by the import
-- (service role). Clients have no access: RLS is on with no policies.
CREATE TABLE public.legacy_users (
  legacy_id uuid PRIMARY KEY,
  email text NOT NULL,
  display_name text,
  avatar_url text,
  timezone text,
  success_threshold numeric,
  week_starts_on smallint,
  claimed_by uuid,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX legacy_users_email_idx ON public.legacy_users (lower(email));
GRANT ALL ON public.legacy_users TO service_role;
ALTER TABLE public.legacy_users ENABLE ROW LEVEL SECURITY;

-- Moves an imported account's rows to the newly signed-in user. Only called from auth
-- triggers after the email is verified; never exposed to clients.
CREATE OR REPLACE FUNCTION public.claim_legacy_user(_new_id uuid, _email text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l public.legacy_users%ROWTYPE;
BEGIN
  IF _email IS NULL THEN RETURN false; END IF;
  SELECT * INTO l FROM public.legacy_users
   WHERE lower(email) = lower(_email) AND claimed_by IS NULL
   FOR UPDATE;
  IF l.legacy_id IS NULL THEN RETURN false; END IF;

  UPDATE public.categories SET user_id = _new_id WHERE user_id = l.legacy_id;
  UPDATE public.habits SET user_id = _new_id WHERE user_id = l.legacy_id;
  UPDATE public.habit_logs SET user_id = _new_id WHERE user_id = l.legacy_id;
  UPDATE public.daily_notes SET user_id = _new_id WHERE user_id = l.legacy_id;
  UPDATE public.goals SET user_id = _new_id WHERE user_id = l.legacy_id;
  UPDATE public.goal_achievements SET user_id = _new_id WHERE user_id = l.legacy_id;

  UPDATE public.profiles SET
    display_name = COALESCE(l.display_name, display_name),
    avatar_url = COALESCE(l.avatar_url, avatar_url),
    timezone = COALESCE(l.timezone, timezone),
    success_threshold = COALESCE(l.success_threshold, success_threshold),
    week_starts_on = COALESCE(l.week_starts_on, week_starts_on)
  WHERE id = _new_id;

  UPDATE public.legacy_users SET claimed_by = _new_id, claimed_at = now() WHERE legacy_id = l.legacy_id;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.claim_legacy_user(uuid, text) FROM PUBLIC, anon, authenticated;

-- Seeds starter categories and habits for a brand-new account.
CREATE OR REPLACE FUNCTION public.seed_starter_data(_uid uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c_health uuid; c_learn uuid; c_work uuid; c_rest uuid;
BEGIN
  INSERT INTO public.categories (user_id, name, color, weight, sort_order) VALUES (_uid, 'สุขภาพ', 'green', 30, 0) RETURNING id INTO c_health;
  INSERT INTO public.categories (user_id, name, color, weight, sort_order) VALUES (_uid, 'การเรียนรู้', 'blue', 25, 1) RETURNING id INTO c_learn;
  INSERT INTO public.categories (user_id, name, color, weight, sort_order) VALUES (_uid, 'การทำงาน', 'amber', 25, 2) RETURNING id INTO c_work;
  INSERT INTO public.categories (user_id, name, color, weight, sort_order) VALUES (_uid, 'การพักผ่อน', 'violet', 20, 3) RETURNING id INTO c_rest;

  INSERT INTO public.habits (user_id, category_id, name, icon, color, tracking_type, target, unit, direction, reminder_time, sort_order) VALUES
    (_uid, c_health, 'ตื่นนอน 06:00 น.', 'sunrise', 'amber', 'checkbox', 1, NULL, 'at_least', '06:00', 0),
    (_uid, c_health, 'ออกกำลังกาย', 'dumbbell', 'green', 'duration', 30, 'นาที', 'at_least', '07:00', 1),
    (_uid, c_learn, 'อ่านหนังสือ', 'book-open', 'blue', 'number', 20, 'หน้า', 'at_least', NULL, 2),
    (_uid, c_health, 'ดื่มน้ำ', 'droplets', 'sky', 'number', 2, 'ลิตร', 'at_least', NULL, 3),
    (_uid, c_learn, 'เรียนรู้สิ่งใหม่', 'lightbulb', 'amber', 'duration', 30, 'นาที', 'at_least', NULL, 4),
    (_uid, c_learn, 'ฝึกภาษา', 'languages', 'violet', 'duration', 20, 'นาที', 'at_least', NULL, 5),
    (_uid, c_work, 'ทำงานหรือเรียนตามเป้าหมาย', 'briefcase', 'slate', 'percentage', 100, '%', 'at_least', NULL, 6),
    (_uid, c_rest, 'ลดการเล่นโทรศัพท์', 'smartphone', 'rose', 'duration', 120, 'นาที', 'at_most', NULL, 7),
    (_uid, c_rest, 'นอนก่อน 23:00 น.', 'moon', 'violet', 'checkbox', 1, NULL, 'at_least', '22:30', 8);
END; $$;
REVOKE ALL ON FUNCTION public.seed_starter_data(uuid) FROM PUBLIC, anon, authenticated;

-- New user: profile, then either reclaim an imported account (verified email only)
-- or seed starter data.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (NEW.id,
          COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
          NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;

  IF NEW.email_confirmed_at IS NOT NULL AND public.claim_legacy_user(NEW.id, NEW.email) THEN
    RETURN NEW;
  END IF;

  PERFORM public.seed_starter_data(NEW.id);
  RETURN NEW;
END; $$;

-- Email verified after sign-up: reclaim an imported account, dropping untouched starter data.
CREATE OR REPLACE FUNCTION public.handle_user_email_confirmed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.legacy_users WHERE lower(email) = lower(NEW.email) AND claimed_by IS NULL) THEN
    IF NOT EXISTS (SELECT 1 FROM public.habit_logs WHERE user_id = NEW.id)
       AND NOT EXISTS (SELECT 1 FROM public.daily_notes WHERE user_id = NEW.id)
       AND NOT EXISTS (SELECT 1 FROM public.goals WHERE user_id = NEW.id) THEN
      DELETE FROM public.habits WHERE user_id = NEW.id;
      DELETE FROM public.categories WHERE user_id = NEW.id;
    END IF;
    PERFORM public.claim_legacy_user(NEW.id, NEW.email);
  END IF;
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_email_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.handle_user_email_confirmed();