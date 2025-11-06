import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { Pinecone } from "https://esm.sh/@pinecone-database/pinecone@2.0.0";
// pdf.js for native PDF text extraction
import * as pdfjsLib from "https://esm.sh/pdfjs-dist@4.8.69/legacy/build/pdf.mjs";

// LangChain imports via npm: prefix for Deno compatibility
import { RecursiveCharacterTextSplitter } from "npm:langchain@0.3.0/text_splitter";
import { OpenAIEmbeddings } from "npm:@langchain/openai@0.3.0";
import { PineconeStore } from "npm:@langchain/pinecone@0.1.0";
import { Document } from "npm:@langchain/core@0.3.0/documents";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { documentId, userId } = await req.json();

    if (!documentId || !userId) {
      throw new Error('Document ID and user ID are required');
    }

    console.log('[PROCESS-DOC] Processing document:', documentId, 'for user:', userId);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get document metadata
    const { data: doc, error: docError } = await supabase
      .from('uploaded_documents')
      .select('*')
      .eq('id', documentId)
      .eq('user_id', userId)
      .single();

    if (docError || !doc) {
      throw new Error('Document not found or access denied');
    }

    // Download document from storage
    const { data: fileData, error: downloadError } = await supabase
      .storage
      .from('health-documents')
      .download(doc.file_path);

    if (downloadError || !fileData) {
      throw new Error('Failed to download document: ' + downloadError?.message);
    }

    console.log('[PROCESS-DOC] Document downloaded, size:', fileData.size);

    // Extract text from document
    let extractedText = '';

    // Helper: extract text from a PDF using pdfjs
    const extractPdfText = async (blob: Blob): Promise<string> => {
      try {
        const arrayBuffer = await blob.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
        let text = '';
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const content = await page.getTextContent();
          const strings = content.items.map((it: any) => (it.str ?? '')).filter(Boolean);
          text += strings.join(' ') + '\n\n';
        }
        return text.trim();
      } catch (e) {
        console.warn('[PROCESS-DOC] pdfjs extraction failed:', e);
        return '';
      }
    };

    // Helper: OCR via OCR.space (optional if OCR_SPACE_API_KEY is configured)
    const ocrWithOcrSpace = async (blob: Blob): Promise<string> => {
      try {
        const OCR_SPACE_API_KEY = Deno.env.get('OCR_SPACE_API_KEY');
        if (!OCR_SPACE_API_KEY) return '';

        const form = new FormData();
        form.append('apikey', OCR_SPACE_API_KEY);
        form.append('language', 'eng');
        form.append('isTable', 'true');
        form.append('OCREngine', '2');
        form.append('scale', 'true');
        form.append('file', new File([blob], doc.file_name, { type: doc.file_type || 'application/octet-stream' }));

        const resp = await fetch('https://api.ocr.space/parse/image', {
          method: 'POST',
          body: form,
        });
        if (!resp.ok) {
          console.warn('[PROCESS-DOC] OCR.space error status:', resp.status);
          return '';
        }
        const json = await resp.json();
        const parsed = json?.ParsedResults?.map((r: any) => r?.ParsedText || '').join('\n') || '';
        return String(parsed).trim();
      } catch (e) {
        console.warn('[PROCESS-DOC] OCR.space exception:', e);
        return '';
      }
    };

    if (doc.file_type === 'text/plain') {
      extractedText = await fileData.text();
    } else if (doc.file_type === 'application/pdf') {
      // Try native PDF text extraction first
      const pdfText = await extractPdfText(fileData);
      extractedText = pdfText;
      // Fallback to OCR if native text is too short
      if (!extractedText || extractedText.length < 200) {
        console.log('[PROCESS-DOC] PDF text seems short; attempting OCR fallback');
        const ocrText = await ocrWithOcrSpace(fileData);
        if (ocrText && ocrText.length > extractedText.length) {
          extractedText = ocrText;
        }
      }
    } else if ((doc.file_type || '').startsWith('image/')) {
      // OCR for images if configured
      const ocrText = await ocrWithOcrSpace(fileData);
      extractedText = ocrText || `Image: ${doc.file_name}`;
    } else {
      extractedText = `Document: ${doc.file_name}\nFile type: ${doc.file_type}`;
    }

    console.log('[PROCESS-DOC] Extracted text length:', extractedText.length);

    // Create embeddings and store in Pinecone using LangChain
    try {
      const pineconeApiKey = Deno.env.get('PINECONE_API_KEY');
      const pineconeIndex = Deno.env.get('PINECONE_INDEX');

      if (!pineconeApiKey || !pineconeIndex) {
        console.warn('[PROCESS-DOC] Pinecone not configured, skipping embedding');
      } else {
        const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
        if (!OPENAI_API_KEY) {
          throw new Error('OPENAI_API_KEY is required for document processing');
        }

        // Initialize LangChain text splitter with better chunking
        const textSplitter = new RecursiveCharacterTextSplitter({
          chunkSize: 1000,
          chunkOverlap: 200,
          separators: ["\n\n", "\n", ". ", " ", ""],
        });

        // Split text into chunks using LangChain
        const chunks = await textSplitter.splitText(extractedText);
        console.log('[PROCESS-DOC] Created', chunks.length, 'chunks using LangChain text splitter');

        // Create LangChain Document objects with metadata
        const documents = chunks.map((chunk, i) => {
          return new Document({
            pageContent: chunk,
            metadata: {
              userId: userId,
              documentId: documentId,
              fileName: doc.file_name,
              chunkIndex: i,
              fileType: doc.file_type,
              uploadedAt: doc.uploaded_at || new Date().toISOString(),
            },
          });
        });

        // Initialize embeddings using LangChain
        const embeddings = new OpenAIEmbeddings({
          openAIApiKey: OPENAI_API_KEY,
          modelName: 'text-embedding-3-small',
        });

        // Initialize Pinecone
        const pc = new Pinecone({ apiKey: pineconeApiKey });
        const index = pc.index(pineconeIndex);

        // Store documents in Pinecone using LangChain's PineconeStore
        await PineconeStore.fromDocuments(documents, embeddings, {
          pineconeIndex: index,
        });

        console.log('[PROCESS-DOC] Successfully stored', documents.length, 'documents in Pinecone using LangChain');
      }
    } catch (pineconeError) {
      console.error('[PROCESS-DOC] Pinecone/LangChain error:', pineconeError);
      
      await supabase
        .from('uploaded_documents')
        .update({
          embedding_status: 'failed',
          embedding_error: pineconeError instanceof Error ? pineconeError.message : 'Unknown error',
          processed_text: extractedText.substring(0, 5000)
        })
        .eq('id', documentId);

      throw new Error('Failed to create embeddings: ' + (pineconeError instanceof Error ? pineconeError.message : 'Unknown error'));
    }

    // Update document status
    const { error: updateError } = await supabase
      .from('uploaded_documents')
      .update({
        embedding_status: 'completed',
        processed_text: extractedText.substring(0, 5000) // Store first 5000 chars
      })
      .eq('id', documentId);

    if (updateError) {
      console.error('[PROCESS-DOC] Error updating document status:', updateError);
    }

    console.log('[PROCESS-DOC] Document processing completed');

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Document processed successfully',
        textLength: extractedText.length
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('[PROCESS-DOC] Error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error occurred' 
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
