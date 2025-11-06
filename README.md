# 🩺 HealthChainAI - Comprehensive Personal Health Assistant

An AI-powered, privacy-first health companion that helps users understand health data, medical documents, and lifestyle choices through intelligent chat and personalized insights.

## 🧠 Overview

**HealthChainAI** combines **OpenAI**, **LangChain**, and **Supabase** to deliver a private, intelligent health assistant.  
It supports document understanding, health profiling, medication lookup, and nutrition tracking — all while keeping data secure within your own Supabase database.

Built with **Retrieval-Augmented Generation (RAG)**, HealthChainAI enables context-aware health conversations using user-uploaded data, and provides persistent chat memory for personalized health insights.

## ✨ Features

- **AI Health Chat** — Personalized guidance using GPT-4o-mini with LangChain’s conversation memory and RAG pipeline
- **Smart Document Processing** — Extracts insights from medical reports using embeddings and vector retrieval
- **Health Profile Management** — Tracks metrics and personal health preferences securely
- **Medication Lookup** — Integrated FDA API for detailed medication information
- **Nutrition Analysis** — Uses USDA FoodData Central for nutritional insights
- **Privacy-Focused** — All data stored securely in Supabase; no external data sharing

## ⚙️ Tech Stack

- **Frontend**: React + TypeScript + Vite
- **UI**: shadcn/ui + Tailwind CSS
- **Backend**: Supabase Edge Functions (Deno)
- **AI**: OpenAI (GPT-4o-mini for chat, text-embedding-3-small for embeddings)
- **AI Framework**: LangChain (RAG, document processing, vector stores)
- **Vector Database**: Pinecone (document retrieval)
- **Database**: Supabase (PostgreSQL)

## 🧬 How It Works

1. **User uploads health documents** → Text extracted and chunked using LangChain’s `RecursiveCharacterTextSplitter`
2. **Embeddings generated** → Stored in Pinecone
3. **User starts a chat** → LangChain retrieves relevant context and builds a health-aware response using RAG
4. **Conversation memory maintained** → Past context stored using LangChain `BufferMemory`
5. **Secure storage** → All private data remains in the user’s Supabase instance

## 👤 User Guide

Follow these steps to get started with HealthChainAI:

1. Sign Up

   - Click “Get Started” on the homepage
   - Create an account with your email and password
   - Confirm your email (check your inbox for the verification link)

2. Sign In

   - Use your email and password to sign in
   - You’ll be redirected to your dashboard/chat

3. Upload Health Documents (optional)

   - In the chat screen, click the upload button (paperclip icon)
   - Select PDF, TXT, DOC/DOCX, or images (e.g., lab reports, prescriptions)
   - Files will appear in “Uploaded Documents” and process automatically

4. Chat with HealthChainAI

   - Ask questions about medications, nutrition, exercises, lifestyle choices, or your uploaded documents
   - The assistant uses your documents to provide context-aware answers

5. Manage Your Data

   - Delete an uploaded document: click the trash icon next to the file name
   - Reset chat history: click “Reset Chat” in the chat header

6. Safety Notice
   - HealthChainAI is not a substitute for professional medical advice
   - Always consult licensed healthcare professionals for diagnosis or treatment

## 🛠️ Prerequisites

- Node.js and npm
- Supabase project (URL + anon key)
- OpenAI API key (stored as a Supabase Edge Function secret)
- Pinecone account + API key
- USDA API key

## ☁️ Deployment to Vercel

- In Vercel (Project Settings → Environment Variables):
  - `VITE_SUPABASE_URL` = your Supabase project URL
  - `VITE_SUPABASE_PUBLISHABLE_KEY` = your Supabase anon key
- In Supabase (Project Settings → Edge Functions → Secrets):
  - `OPENAI_API_KEY`, `PINECONE_API_KEY`, `PINECONE_INDEX`, `USDA_API_KEY`

Deploy Edge Functions:

```sh
npm i -g supabase
supabase login
supabase link --project-ref your-project-ref
supabase functions deploy chat
supabase functions deploy process-document
supabase functions deploy medication-lookup
supabase functions deploy nutrition-lookup
```

## 📜 License

This project is licensed under the [MIT License](LICENSE).

You are free to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of this software, provided that proper credit is given to the original author.

## 🤝 Contributing

Contributions are welcome!  
If you’d like to improve this project:

1. Fork the repository
2. Create a new branch (`git checkout -b feature-name`)
3. Commit your changes (`git commit -m "Add feature"`)
4. Push to your branch (`git push origin feature-name`)
5. Open a Pull Request

Please ensure your changes are clear, tested, and documented.
