import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Send, Upload, AlertTriangle, FileText, Loader2, Trash2, RotateCcw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

interface ChatInterfaceProps {
  userId: string;
}

const ChatInterface = ({ userId }: ChatInterfaceProps) => {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [resettingChat, setResettingChat] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadMessages();
    loadUploadedFiles();
  }, [userId]);

  useEffect(() => {
    // Always scroll to bottom when messages change
    endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    // Also scroll when loading indicator toggles (e.g., "Thinking...")
    endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [loading]);

  const loadMessages = async () => {
    try {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      setMessages((data || []) as Message[]);
    } catch (error) {
      console.error("Error loading messages:", error);
    }
  };

  const loadUploadedFiles = async () => {
    try {
      const { data, error } = await supabase
        .from("uploaded_documents")
        .select("*")
        .eq("user_id", userId)
        .order("uploaded_at", { ascending: false });

      if (error) throw error;
      setUploadedFiles(data || []);
    } catch (error) {
      console.error("Error loading files:", error);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);

    try {
      for (const file of Array.from(files)) {
        // Upload to storage
        const filePath = `${userId}/${Date.now()}-${file.name}`;
        
        const { error: uploadError } = await supabase.storage
          .from('health-documents')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        // Save metadata to database
        const { data: docData, error: docError } = await supabase
          .from('uploaded_documents')
          .insert({
            user_id: userId,
            file_name: file.name,
            file_path: filePath,
            file_type: file.type,
            file_size: file.size,
          })
          .select()
          .single();

        if (docError) throw docError;

        // Trigger document processing
        const { error: processError } = await supabase.functions.invoke('process-document', {
          body: { documentId: docData.id, userId }
        });

        if (processError) {
          console.error('Error processing document:', processError);
        }

        toast({
          title: "File uploaded",
          description: `${file.name} is being processed...`,
        });
      }

      await loadUploadedFiles();
      
    } catch (error: any) {
      console.error('Error uploading file:', error);
      toast({
        variant: "destructive",
        title: "Upload failed",
        description: error.message || "There was an error uploading your file.",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDeleteDocument = async (doc: any) => {
    if (deletingFileId) return;
    setDeletingFileId(doc.id);
    try {
      const { error: storageError } = await supabase.storage
        .from('health-documents')
        .remove([doc.file_path]);
      if (storageError) throw storageError;

      const { error: dbError } = await supabase
        .from('uploaded_documents')
        .delete()
        .eq('id', doc.id);
      if (dbError) throw dbError;

      toast({ title: 'Document deleted', description: doc.file_name });
      await loadUploadedFiles();
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Delete failed', description: error.message || 'Unable to delete document.' });
    } finally {
      setDeletingFileId(null);
    }
  };

  const handleResetChat = async () => {
    if (resettingChat) return;
    const confirmReset = window.confirm('This will permanently delete your chat history. Continue?');
    if (!confirmReset) return;
    setResettingChat(true);
    try {
      const { error } = await supabase
        .from('chat_messages')
        .delete()
        .eq('user_id', userId);
      if (error) throw error;
      setMessages([]);
      toast({ title: 'Chat reset', description: 'Your chat history has been cleared.' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Reset failed', description: error.message || 'Unable to reset chat.' });
    } finally {
      setResettingChat(false);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");

    // Optimistically render the user's message
    const tempMessage: Message = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: userMessage,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempMessage]);

    setLoading(true);

    try {
      // Call the chat edge function (uses OpenAI)
      const { data, error } = await supabase.functions.invoke('chat', {
        body: { message: userMessage, userId }
      });

      if (error) throw error;

      // Reload messages from DB to replace the temp message with real records
      await loadMessages();
      
    } catch (error: any) {
      console.error("Error sending message:", error);
      // Remove temp message on error
      setMessages((prev) => prev.filter((m) => m.id !== tempMessage.id));
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to send message. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-12rem)]">
      <Alert className="mb-4 border-destructive/50 bg-destructive/10">
        <AlertTriangle className="h-4 w-4 text-destructive" />
        <AlertDescription className="text-sm">
          ⚠️ HealthChainAI is not a substitute for professional medical advice. Always consult with healthcare professionals for serious symptoms or medical decisions.
        </AlertDescription>
      </Alert>

      {/* Uploaded Documents */}
      {uploadedFiles.length > 0 && (
        <div className="mb-4">
          <p className="text-xs text-muted-foreground mb-2 flex items-center gap-2">
            <FileText className="h-3 w-3" />
            Uploaded Documents ({uploadedFiles.length})
          </p>
          <div className="flex gap-2 flex-wrap">
            {uploadedFiles.slice(0, 5).map((file) => (
              <div
                key={file.id}
                className="text-xs px-3 py-1.5 bg-card border border-border rounded-md flex items-center gap-2"
                title={file.file_name}
              >
                <FileText className="h-3 w-3" />
                <span className="max-w-[150px] truncate">{file.file_name}</span>
                {file.embedding_status === 'completed' && (
                  <span className="text-green-500" title="Processed">✓</span>
                )}
                {file.embedding_status === 'pending' && (
                  <Loader2 className="h-3 w-3 animate-spin" />
                )}
                {file.embedding_status === 'failed' && (
                  <span className="text-red-500" title="Processing failed">✗</span>
                )}
                <button
                  className="ml-1 inline-flex items-center justify-center rounded hover:text-destructive"
                  title="Delete document"
                  onClick={() => handleDeleteDocument(file)}
                  disabled={deletingFileId === file.id}
                >
                  {deletingFileId === file.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Trash2 className="h-3 w-3" />
                  )}
                </button>
              </div>
            ))}
            {uploadedFiles.length > 5 && (
              <div className="text-xs px-3 py-1.5 text-muted-foreground">
                +{uploadedFiles.length - 5} more
              </div>
            )}
          </div>
        </div>
      )}

      <Card className="h-full border-border bg-card/50 backdrop-blur-sm shadow-xl flex flex-col">
        <div className="p-4 border-b border-border flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-lg">Health Assistant Chat</h2>
            <p className="text-sm text-muted-foreground">
              Ask about medications, nutrition, or your health documents
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleResetChat} disabled={resettingChat} title="Reset chat history">
              {resettingChat ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}<span className="ml-2 hidden sm:inline">Reset Chat</span>
            </Button>
          </div>
        </div>

        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          <div className="space-y-4">
            {messages.length === 0 && (
              <div className="text-center text-muted-foreground py-8">
                <p className="text-lg mb-2">👋 Welcome to HealthChainAI!</p>
                <p className="text-sm">I can help you with:</p>
                <ul className="text-sm mt-2 space-y-1">
                  <li>• Medication information and side effects</li>
                  <li>• Nutrition facts and meal planning</li>
                  <li>• Analyzing your uploaded medical documents</li>
                  <li>• General health questions</li>
                </ul>
              </div>
            )}
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-3 ${
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-primary/10 text-foreground border border-primary/20"
                  }`}
                >
                  {message.role === "assistant" ? (
                    <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:text-foreground prose-p:text-foreground prose-li:text-foreground prose-strong:text-foreground prose-em:text-foreground prose-ol:text-foreground prose-ul:marker:text-foreground">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {message.content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  )}
                  <p className="text-xs opacity-70 mt-1">
                    {new Date(message.created_at).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="max-w-[80%] rounded-lg px-4 py-3 bg-secondary text-secondary-foreground">
                  <div className="flex gap-2 items-center">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm">Thinking...</span>
                  </div>
                </div>
              </div>
            )}
            <div ref={endOfMessagesRef} />
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-border">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".pdf,.txt,.doc,.docx,image/*"
            multiple
            className="hidden"
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title="Upload medical documents"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
            </Button>
            <Input
              placeholder="Ask about medications, nutrition, or your health..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
              disabled={loading}
            />
            <Button onClick={handleSend} disabled={loading || !input.trim()}>
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Upload documents • Ask about medications or nutrition • Get personalized insights
          </p>
        </div>
      </Card>
    </div>
  );
};

export default ChatInterface;