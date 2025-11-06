import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { LogOut, User as UserIcon } from "lucide-react";
import ChatInterface from "@/components/ChatInterface";
import HealthProfileSetup from "@/components/HealthProfileSetup";

const Dashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasHealthProfile, setHasHealthProfile] = useState(false);
  const [displayName, setDisplayName] = useState<string>("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
        checkHealthProfile(session.user.id);
        fetchProfileName(session.user.id, session.user.email || "");
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
        checkHealthProfile(session.user.id);
        fetchProfileName(session.user.id, session.user.email || "");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const checkHealthProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("health_profiles")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) throw error;
      setHasHealthProfile(!!data);
    } catch (error) {
      console.error("Error checking health profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProfileName = async (userId: string, fallbackEmail: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", userId)
        .maybeSingle();

      if (error) throw error;

      const name = data?.full_name?.trim();
      setDisplayName(name && name.length > 0 ? name : fallbackEmail);
    } catch (err) {
      // Fallback to email if profile not found or any error occurs
      setDisplayName(fallbackEmail);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const handleProfileComplete = () => {
    setHasHealthProfile(true);
    toast({
      title: "Profile complete!",
      description: "You can now start chatting with your health assistant.",
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary">
      <header className="border-b border-border bg-card/30 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <UserIcon className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">Welcome Back!</h2>
              <p className="text-sm text-muted-foreground">{displayName}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleSignOut}>
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {!hasHealthProfile ? (
          <HealthProfileSetup onComplete={handleProfileComplete} />
        ) : (
          <ChatInterface userId={user?.id || ""} />
        )}
      </main>
    </div>
  );
};

export default Dashboard;