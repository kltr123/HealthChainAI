-- Create storage bucket for health documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('health-documents', 'health-documents', false);

-- Create RLS policies for health documents bucket
CREATE POLICY "Users can upload their own health documents"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'health-documents' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view their own health documents"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'health-documents' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own health documents"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'health-documents' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Add embedding metadata to uploaded_documents table
ALTER TABLE uploaded_documents
ADD COLUMN IF NOT EXISTS embedding_status text DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS embedding_error text,
ADD COLUMN IF NOT EXISTS processed_text text;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_uploaded_documents_user_id ON uploaded_documents(user_id);
CREATE INDEX IF NOT EXISTS idx_uploaded_documents_status ON uploaded_documents(embedding_status);