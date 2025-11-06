import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { z } from "zod";

const healthProfileSchema = z.object({
  age: z.number().min(1).max(120),
  gender: z.string().min(1),
  height_cm: z.number().min(50).max(300),
  weight_kg: z.number().min(20).max(500),
});

interface HealthProfileSetupProps {
  onComplete: () => void;
}

const HealthProfileSetup = ({ onComplete }: HealthProfileSetupProps) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [allergies, setAllergies] = useState<string[]>([]);
  const [currentAllergy, setCurrentAllergy] = useState("");
  const [conditions, setConditions] = useState<string[]>([]);
  const [currentCondition, setCurrentCondition] = useState("");
  const [dietaryPrefs, setDietaryPrefs] = useState<string[]>([]);
  const [currentDiet, setCurrentDiet] = useState("");
  const [healthGoals, setHealthGoals] = useState<string[]>([]);
  const [currentGoal, setCurrentGoal] = useState("");

  const addItem = (value: string, setter: React.Dispatch<React.SetStateAction<string[]>>, currentSetter: React.Dispatch<React.SetStateAction<string>>) => {
    if (value.trim()) {
      setter(prev => [...prev, value.trim()]);
      currentSetter("");
    }
  };

  const removeItem = (index: number, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const validation = healthProfileSchema.parse({
        age: parseInt(age),
        gender,
        height_cm: parseFloat(height),
        weight_kg: parseFloat(weight),
      });

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No user found");

      const { error } = await supabase.from("health_profiles").insert({
        user_id: user.id,
        age: validation.age,
        gender: validation.gender,
        height_cm: validation.height_cm,
        weight_kg: validation.weight_kg,
        allergies,
        medical_conditions: conditions,
        dietary_preferences: dietaryPrefs,
        health_goals: healthGoals,
      });

      if (error) throw error;

      toast({
        title: "Profile saved!",
        description: "Your health profile has been created successfully.",
      });
      onComplete();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to save health profile.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="max-w-3xl mx-auto border-border bg-card/50 backdrop-blur-sm shadow-xl">
      <CardHeader>
        <CardTitle className="text-2xl">Complete Your Health Profile</CardTitle>
        <CardDescription>
          Help us personalize your health assistant by providing some basic information.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="age">Age *</Label>
              <Input
                id="age"
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gender">Gender *</Label>
              <Select value={gender} onValueChange={setGender} required>
                <SelectTrigger>
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                  <SelectItem value="prefer-not-to-say">Prefer not to say</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="height">Height (cm) *</Label>
              <Input
                id="height"
                type="number"
                step="0.1"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="weight">Weight (kg) *</Label>
              <Input
                id="weight"
                type="number"
                step="0.1"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="allergies">Allergies</Label>
            <div className="flex gap-2">
              <Input
                id="allergies"
                value={currentAllergy}
                onChange={(e) => setCurrentAllergy(e.target.value)}
                placeholder="Add allergy and press Enter"
                onKeyPress={(e) => e.key === "Enter" && (e.preventDefault(), addItem(currentAllergy, setAllergies, setCurrentAllergy))}
              />
              <Button type="button" onClick={() => addItem(currentAllergy, setAllergies, setCurrentAllergy)}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {allergies.map((allergy, index) => (
                <Badge key={index} variant="secondary" className="gap-1">
                  {allergy}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => removeItem(index, setAllergies)} />
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="conditions">Medical Conditions</Label>
            <div className="flex gap-2">
              <Input
                id="conditions"
                value={currentCondition}
                onChange={(e) => setCurrentCondition(e.target.value)}
                placeholder="Add condition and press Enter"
                onKeyPress={(e) => e.key === "Enter" && (e.preventDefault(), addItem(currentCondition, setConditions, setCurrentCondition))}
              />
              <Button type="button" onClick={() => addItem(currentCondition, setConditions, setCurrentCondition)}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {conditions.map((condition, index) => (
                <Badge key={index} variant="secondary" className="gap-1">
                  {condition}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => removeItem(index, setConditions)} />
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="diet">Dietary Preferences</Label>
            <div className="flex gap-2">
              <Input
                id="diet"
                value={currentDiet}
                onChange={(e) => setCurrentDiet(e.target.value)}
                placeholder="e.g., Vegetarian, Low-carb"
                onKeyPress={(e) => e.key === "Enter" && (e.preventDefault(), addItem(currentDiet, setDietaryPrefs, setCurrentDiet))}
              />
              <Button type="button" onClick={() => addItem(currentDiet, setDietaryPrefs, setCurrentDiet)}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {dietaryPrefs.map((pref, index) => (
                <Badge key={index} variant="secondary" className="gap-1">
                  {pref}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => removeItem(index, setDietaryPrefs)} />
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="goals">Health Goals</Label>
            <div className="flex gap-2">
              <Input
                id="goals"
                value={currentGoal}
                onChange={(e) => setCurrentGoal(e.target.value)}
                placeholder="e.g., Weight loss, Better sleep"
                onKeyPress={(e) => e.key === "Enter" && (e.preventDefault(), addItem(currentGoal, setHealthGoals, setCurrentGoal))}
              />
              <Button type="button" onClick={() => addItem(currentGoal, setHealthGoals, setCurrentGoal)}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {healthGoals.map((goal, index) => (
                <Badge key={index} variant="secondary" className="gap-1">
                  {goal}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => removeItem(index, setHealthGoals)} />
                </Badge>
              ))}
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Saving..." : "Complete Profile"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default HealthProfileSetup;