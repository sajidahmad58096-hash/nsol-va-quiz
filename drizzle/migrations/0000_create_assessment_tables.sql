CREATE TABLE public.assessments(
  id uuid PRIMARY KEY,
  candidate jsonb NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  flags jsonb NOT NULL DEFAULT '[]'::jsonb,
  current_question integer NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.submissions(
  id uuid PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  role text NOT NULL,
  mode text NOT NULL,
  score integer NOT NULL,
  time text NOT NULL,
  report jsonb NOT NULL,
  answers jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX submissions_created_at_idx ON public.submissions (created_at DESC, id);
CREATE TABLE public.app_settings(
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  pass_threshold integer NOT NULL DEFAULT 75,
  shuffle_choices boolean NOT NULL DEFAULT true
);
CREATE TABLE public.question_overrides(
  id integer PRIMARY KEY,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.assessments, public.submissions, public.app_settings, public.question_overrides TO service_role;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_overrides ENABLE ROW LEVEL SECURITY;
INSERT INTO public.app_settings(id) VALUES (1);