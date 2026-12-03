-- Polka database structure (self-hosted Supabase at polka.lootbooks.ru).
-- Structure only, no user data. Matches the live server as of 2026-11-30.
--
-- To recreate on a fresh self-hosted Supabase, run as supabase_admin
-- (the event trigger needs a superuser):
--   docker compose exec -T db psql -U supabase_admin -d postgres < schema.sql
-- When the structure changes on the server, update this file too.

BEGIN;

-- Turn on row level security automatically for every new table in public,
-- so a new table is never readable by everyone by accident (same as Supabase Cloud).
CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'pg_catalog'
AS $$
DECLARE cmd record;
BEGIN
  FOR cmd IN SELECT * FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE','CREATE TABLE AS','SELECT INTO') AND object_type IN ('table','partitioned table')
  LOOP
    IF cmd.schema_name IN ('public') THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION WHEN OTHERS THEN
        RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
    END IF;
  END LOOP;
END;
$$;

CREATE EVENT TRIGGER ensure_rls ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE','CREATE TABLE AS','SELECT INTO')
  EXECUTE FUNCTION public.rls_auto_enable();

-- One row per book on a user's shelf
CREATE TABLE public.books (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title       text NOT NULL,
  author      text,
  height      text NOT NULL DEFAULT 'h-52',          -- spine height (Tailwind class)
  width       text NOT NULL DEFAULT 'w-9',           -- spine width (Tailwind class)
  spine_color text NOT NULL DEFAULT 'bg-[#3b3b3b]',  -- spine color (Tailwind class)
  spine_image text,
  cover_image text,
  tilt        integer DEFAULT 0,
  status      text DEFAULT 'To Read'
              CONSTRAINT books_status_check CHECK (status IN ('To Read', 'Reading', 'Finished')),
  completed_at timestamptz,                         -- when the book was finished
  created_at  timestamptz DEFAULT now(),
  pages       integer,
  spine_rgb   text                                   -- spine colour from the cover, '#rrggbb'
);
ALTER TABLE public.books OWNER TO postgres;

-- The shelf is loaded with "where user_id = ..."
CREATE INDEX books_user_id_idx ON public.books (user_id);

-- Each user sees and changes only their own books
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage their own books" ON public.books
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT ALL ON public.books TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE public.books_id_seq TO anon, authenticated, service_role;

-- Shelf settings and the share link, one row per user
CREATE TABLE public.shelves (
  user_id      uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  share_token  text UNIQUE,                         -- NULL = link is off
  display_name text                                  -- nickname on the shared shelf
               CONSTRAINT shelves_display_name_check CHECK (char_length(display_name) BETWEEN 1 AND 30),
  decor_id     text,
  decor_height integer,
  updated_at   timestamptz DEFAULT now()
);
ALTER TABLE public.shelves OWNER TO postgres;
ALTER TABLE public.shelves ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their own shelf" ON public.shelves
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT SELECT, INSERT, UPDATE ON public.shelves TO authenticated;

-- A shared shelf by its link: finished books only, no owner data
CREATE FUNCTION public.get_shared_shelf(p_token text) RETURNS json
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path TO 'public'
AS $$
  SELECT json_build_object(
    'display_name', s.display_name,
    'decor_id', s.decor_id,
    'decor_height', s.decor_height,
    'books', COALESCE((
      SELECT json_agg(json_build_object(
        'id', b.id, 'title', b.title, 'author', b.author, 'height', b.height,
        'pages', b.pages, 'tilt', b.tilt, 'status', b.status, 'spine_rgb', b.spine_rgb,
        -- covers are shown on the book card; uploaded data URLs can be hundreds of KB,
        -- so those go out only while the spine colour still has to be taken from them
        'cover_image', CASE WHEN b.spine_rgb IS NULL OR b.cover_image NOT LIKE 'data:%' THEN b.cover_image END,
        'completed_at', b.completed_at) ORDER BY b.id)
      FROM public.books b
      WHERE b.user_id = s.user_id AND b.status = 'Finished'), '[]'::json))
  FROM public.shelves s
  WHERE p_token IS NOT NULL AND s.share_token = p_token;
$$;
ALTER FUNCTION public.get_shared_shelf(text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_shared_shelf(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_shelf(text) TO anon, authenticated;

COMMIT;
