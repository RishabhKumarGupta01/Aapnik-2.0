
ALTER TABLE public.subscriptions 
ADD COLUMN IF NOT EXISTS is_trial boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS trial_started_at timestamp with time zone;
