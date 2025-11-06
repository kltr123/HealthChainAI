import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HeartPulse, Shield, Brain, FileText, Pill, Apple } from "lucide-react";
import { useNavigate } from "react-router-dom";

const Index = () => {
  const navigate = useNavigate();

  const features = [
    {
      icon: Brain,
      title: "AI-Powered Insights",
      description: "Get personalized health guidance based on your unique profile",
    },
    {
      icon: FileText,
      title: "Document Analysis",
      description: "Upload lab reports and prescriptions for instant, clear summaries",
    },
    {
      icon: Pill,
      title: "Medication Lookup",
      description: "Access verified information about medications and interactions",
    },
    {
      icon: Apple,
      title: "Nutrition Guidance",
      description: "Receive meal plans tailored to your health goals and restrictions",
    },
    {
      icon: Shield,
      title: "Privacy First",
      description: "Your health data is encrypted and secure, always under your control",
    },
    {
      icon: HeartPulse,
      title: "24/7 Assistant",
      description: "Ask health questions anytime and get evidence-based answers",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary">
      {/* Hero Section */}
      <section className="container mx-auto px-4 py-16 text-center">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="inline-flex p-4 rounded-full bg-primary/10 mb-4">
            <HeartPulse className="w-16 h-16 text-primary" />
          </div>
          <p className="text-5xl md:text-6xl font-bold bg-gradient-to-r from-cyan-300 via-cyan-400 to-teal-400 bg-clip-text text-transparent animate-pulse drop-shadow-[0_0_25px_rgba(34,211,238,0.4)]">
            HealthChainAI
          </p>
          <h1 className="text-5xl md:text-6xl font-bold tracking-tight">
            Comprehensive Personal
            <br />
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Health Assistant
            </span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Your intelligent, privacy-focused AI companion for understanding health data, 
            documents, and lifestyle choices.
          </p>
          <div className="flex gap-4 justify-center mt-8">
            <Button size="lg" onClick={() => navigate("/auth")} className="shadow-lg">
              Get Started
            </Button>
            <Button size="lg" variant="outline" onClick={() => navigate("/auth")}>
              Sign In
            </Button>
          </div>
          <p className="text-sm text-muted-foreground mt-4">
            ⚠️ HealthChainAI is not a substitute for professional medical advice
          </p>
        </div>
      </section>

      {/* Features Grid */}
      <section className="container mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-center mb-12">
          Everything You Need for Better Health Understanding
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {features.map((feature, index) => (
            <Card 
              key={index} 
              className="border-border bg-card/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
            >
              <CardHeader>
                <div className="p-3 rounded-lg bg-primary/10 w-fit mb-3">
                  <feature.icon className="w-6 h-6 text-primary" />
                </div>
                <CardTitle className="text-xl">{feature.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-base">
                  {feature.description}
                </CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Trust Section */}
      <section className="container mx-auto px-4 py-16">
        <Card className="max-w-4xl mx-auto border-border bg-card/50 backdrop-blur-sm shadow-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-3xl mb-4">Built on Trust & Transparency</CardTitle>
            <CardDescription className="text-base">
              We prioritize your privacy and safety above all else
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-3 gap-6 text-center">
              <div>
                <h3 className="font-semibold text-lg mb-2">🔒 Encrypted</h3>
                <p className="text-sm text-muted-foreground">
                  All your health data is encrypted end-to-end
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-lg mb-2">📚 Source-Backed</h3>
                <p className="text-sm text-muted-foreground">
                  Every claim is backed by verified medical sources
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-lg mb-2">🗑️ Your Control</h3>
                <p className="text-sm text-muted-foreground">
                  Delete your data anytime, no questions asked
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-16 text-center">
        <div className="max-w-2xl mx-auto space-y-6">
          <h2 className="text-4xl font-bold">Ready to Take Control?</h2>
          <p className="text-lg text-muted-foreground">
            Start your journey to better health understanding today
          </p>
          <Button size="lg" onClick={() => navigate("/auth")} className="shadow-lg">
            Create Your Account
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© 2025 HealthChainAI. Privacy-focused health assistance.</p>
          <p className="mt-2">Always consult healthcare professionals for medical advice.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;