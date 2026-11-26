-- Practical Assignment 1 - Task Manager & Team Collaboration
-- Run this script in the Supabase SQL Editor for your demonstration project.

-- 1. Create the tasks table with the exact required columns
CREATE TABLE IF NOT EXISTS public.tasks (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  completed BOOLEAN NOT NULL DEFAULT FALSE
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- 3. Grant table permissions to Supabase API roles
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tasks TO anon, authenticated;

-- 4. Configure public demonstration CRUD policies (no login required)
-- Remove existing policies with the same names if re-running the script
DROP POLICY IF EXISTS "Public demo read tasks" ON public.tasks;
DROP POLICY IF EXISTS "Public demo insert tasks" ON public.tasks;
DROP POLICY IF EXISTS "Public demo update tasks" ON public.tasks;
DROP POLICY IF EXISTS "Public demo delete tasks" ON public.tasks;

CREATE POLICY "Public demo read tasks"
  ON public.tasks
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public demo insert tasks"
  ON public.tasks
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Public demo update tasks"
  ON public.tasks
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public demo delete tasks"
  ON public.tasks
  FOR DELETE
  TO anon, authenticated
  USING (true);

-- 5. Insert demonstration test data (optional starter rows)
INSERT INTO public.tasks (title, description, completed)
VALUES
  ('Set up Supabase database', 'Run database.sql and verify the tasks table exists.', true),
  ('Configure config.json', 'Add the project URL and public publishable key.', false),
  ('Collaborate via Pull Request', 'Have a teammate add contribution.html and contribution.json.', false);
