-- Create payment_history table to track due payments collected
CREATE TABLE public.payment_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  amount NUMERIC NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  notes TEXT,
  balance_before NUMERIC NOT NULL,
  balance_after NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.payment_history ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Members can view payment history"
ON public.payment_history
FOR SELECT
USING (is_shop_member(auth.uid(), shop_id));

CREATE POLICY "Members can insert payment history"
ON public.payment_history
FOR INSERT
WITH CHECK (is_shop_member(auth.uid(), shop_id));

-- Create index for faster lookups
CREATE INDEX idx_payment_history_customer_id ON public.payment_history(customer_id);
CREATE INDEX idx_payment_history_shop_id ON public.payment_history(shop_id);
CREATE INDEX idx_payment_history_created_at ON public.payment_history(created_at DESC);