import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { Pinecone } from "https://esm.sh/@pinecone-database/pinecone@2.0.0";

// LangChain imports via npm: prefix for Deno compatibility
import { ChatOpenAI } from "npm:@langchain/openai@0.3.0";
import { OpenAIEmbeddings } from "npm:@langchain/openai@0.3.0";
import { PineconeStore } from "npm:@langchain/pinecone@0.1.0";
import { HumanMessage, AIMessage, SystemMessage } from "npm:@langchain/core@0.3.0/messages";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface Message {
  role: string;
  content: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, userId } = await req.json();

    if (!message || !userId) {
      throw new Error('Message and userId are required');
    }

    console.log('[CHAT] Processing message for user:', userId);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user's health profile
    const { data: healthProfile, error: profileError } = await supabase
      .from('health_profiles')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (profileError) {
      console.error('[CHAT] Error fetching health profile:', profileError);
    }

    // Get recent chat history (last 10 messages)
    const { data: chatHistory, error: historyError } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);

    if (historyError) {
      console.error('[CHAT] Error fetching chat history:', historyError);
    }

    // Reverse to chronological order
    const recentMessages = (chatHistory || []).reverse();

    // Check for emergency keywords
    const emergencyKeywords = [
      'chest pain', 'heart attack', 'stroke', 'can\'t breathe', 'suicide', 'suicidal',
      'severe bleeding', 'overdose', 'poisoning', 'unconscious', 'seizure'
    ];
    
    const isEmergency = emergencyKeywords.some(keyword => 
      message.toLowerCase().includes(keyword)
    );

    if (isEmergency) {
      const emergencyResponse = `🚨 **EMERGENCY ALERT** 🚨

I've detected that you may be experiencing a medical emergency. Please:

1. **Call emergency services immediately** (911 in the US, 112 in Europe, or your local emergency number)
2. **Do not wait for online advice**
3. **Seek immediate professional medical help**

If you're having thoughts of self-harm, please contact:
- National Suicide Prevention Lifeline: 988 (US)
- Crisis Text Line: Text HOME to 741741

I'm an AI assistant and cannot provide emergency medical care. Your safety is the top priority.`;

      // Save the emergency message exchange
      await supabase.from('chat_messages').insert([
        { user_id: userId, role: 'user', content: message },
        { user_id: userId, role: 'assistant', content: emergencyResponse }
      ]);

      return new Response(JSON.stringify({ response: emergencyResponse }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Initialize OpenAI API key
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    if (!OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    // Build context from health profile
    let profileContext = '';
    if (healthProfile) {
      profileContext = `\n\nUser Health Profile:
- Age: ${healthProfile.age || 'Not specified'}
- Gender: ${healthProfile.gender || 'Not specified'}
- Height: ${healthProfile.height_cm ? healthProfile.height_cm + ' cm' : 'Not specified'}
- Weight: ${healthProfile.weight_kg ? healthProfile.weight_kg + ' kg' : 'Not specified'}
- Allergies: ${healthProfile.allergies?.join(', ') || 'None specified'}
- Medical Conditions: ${healthProfile.medical_conditions?.join(', ') || 'None specified'}
- Dietary Preferences: ${healthProfile.dietary_preferences?.join(', ') || 'None specified'}
- Health Goals: ${healthProfile.health_goals?.join(', ') || 'None specified'}`;
    }

    // Initialize LangChain components
    const embeddings = new OpenAIEmbeddings({
      openAIApiKey: OPENAI_API_KEY,
      modelName: 'text-embedding-3-small',
    });

    const llm = new ChatOpenAI({
      openAIApiKey: OPENAI_API_KEY,
      modelName: 'gpt-4o-mini',
      temperature: 0.7,
      maxTokens: 1000,
    });

    // Build system prompt
    const systemPrompt = `You are a knowledgeable Personal Health Assistant. Your role is to:
1. Provide evidence-based health information
2. Personalize responses based on the user's health profile
3. Reference their uploaded medical documents when relevant
4. Always include appropriate disclaimers
5. Cite sources when making factual claims
6. Be supportive and empathetic

CRITICAL: You are NOT a doctor. Always remind users that your information is for educational purposes only and they should consult healthcare professionals for medical advice.

${profileContext}

**DISCLAIMER**: Always include this at the end of health-related responses:
"⚠️ *This information is for educational purposes only and is not a substitute for professional medical advice, diagnosis, or treatment. Please consult with a qualified healthcare provider for personalized medical guidance.*"`;

    // Initialize Pinecone vector store for RAG if available
    let vectorStore: PineconeStore | null = null;
    const pineconeApiKey = Deno.env.get('PINECONE_API_KEY');
    const pineconeIndex = Deno.env.get('PINECONE_INDEX');
    
    if (pineconeApiKey && pineconeIndex) {
      try {
        console.log('[CHAT] Initializing Pinecone vector store...');
        const pc = new Pinecone({ apiKey: pineconeApiKey });
        const index = pc.index(pineconeIndex);

        vectorStore = await PineconeStore.fromExistingIndex(embeddings, {
          pineconeIndex: index,
        });

        console.log('[CHAT] Pinecone vector store initialized');
      } catch (pineconeError) {
        console.error('[CHAT] Pinecone initialization error:', pineconeError);
        // Continue without RAG
      }
    }

    let assistantMessage: string;

    // Use RAG if vector store is available, otherwise use simple chat
    if (vectorStore) {
      console.log('[CHAT] Using RAG chain with document retrieval...');
      
      // Create retriever with user filter
      const retriever = vectorStore.asRetriever({
        k: 3,
        filter: { userId: userId },
      });

      // Retrieve relevant documents
      const relevantDocs = await retriever.getRelevantDocuments(message);
      
      // Build context from retrieved documents
      let documentContext = '';
      if (relevantDocs && relevantDocs.length > 0) {
        documentContext = '\n\n**Retrieved from your documents:**\n' + 
          relevantDocs.map((doc, i) => 
            `${i + 1}. ${doc.pageContent.substring(0, 300)}${doc.pageContent.length > 300 ? '...' : ''} (from ${doc.metadata?.fileName || 'uploaded file'})`
          ).join('\n\n');
        console.log('[CHAT] Retrieved', relevantDocs.length, 'relevant documents');
      }

      // Build conversation history string
      let conversationHistory = '';
      if (recentMessages.length > 0) {
        conversationHistory = '\n\n**Previous conversation:**\n' +
          recentMessages.map(msg => 
            `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`
          ).join('\n');
      }

      // Create enhanced prompt with context
      const enhancedPrompt = `${systemPrompt}${documentContext}${conversationHistory}

User Question: ${message}

Please provide a helpful answer based on the context above:`;

      // Use simple LLM call with enhanced context
      const response = await llm.invoke([
        new SystemMessage(enhancedPrompt)
      ]);

      assistantMessage = response.content as string;
      console.log('[CHAT] RAG chain completed');
    } else {
      console.log('[CHAT] Using simple chat without RAG...');
      
      // Convert messages to LangChain format
      const langchainMessages = [
        new SystemMessage(systemPrompt),
        ...recentMessages.map((msg) => {
          if (msg.role === 'user') {
            return new HumanMessage(msg.content);
          } else {
            return new AIMessage(msg.content);
          }
        }),
        new HumanMessage(message),
      ];

      // Call LLM directly
      const response = await llm.invoke(langchainMessages);
      assistantMessage = response.content as string;
      console.log('[CHAT] Simple chat completed');
    }

    // Save both messages to database
    const { error: saveError } = await supabase.from('chat_messages').insert([
      { user_id: userId, role: 'user', content: message },
      { user_id: userId, role: 'assistant', content: assistantMessage }
    ]);

    if (saveError) {
      console.error('[CHAT] Error saving messages:', saveError);
      // Continue anyway, don't fail the request
    }

    return new Response(JSON.stringify({ response: assistantMessage }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('[CHAT] Error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error occurred',
        details: 'Please try again or contact support if the issue persists.'
      }), 
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
