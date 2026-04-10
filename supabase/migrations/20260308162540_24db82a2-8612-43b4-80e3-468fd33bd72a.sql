
-- Create storage bucket for invoice signatures
INSERT INTO storage.buckets (id, name, public) VALUES ('invoice-signatures', 'invoice-signatures', true);

-- Allow authenticated users to upload signatures
CREATE POLICY "Authenticated users can upload signatures"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'invoice-signatures');

-- Allow authenticated users to update their signatures
CREATE POLICY "Authenticated users can update signatures"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'invoice-signatures');

-- Allow authenticated users to delete their signatures
CREATE POLICY "Authenticated users can delete signatures"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'invoice-signatures');

-- Allow public read access
CREATE POLICY "Public read access for signatures"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'invoice-signatures');
