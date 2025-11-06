import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { query, userId } = await req.json();

    if (!query) {
      throw new Error('Query is required');
    }

    console.log('[NUTRITION] Looking up nutrition info for:', query);

    const USDA_API_KEY = Deno.env.get('USDA_API_KEY');
    
    if (!USDA_API_KEY) {
      throw new Error('USDA API key not configured');
    }

    // Search for food items using USDA FoodData Central API
    const searchUrl = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${USDA_API_KEY}&query=${encodeURIComponent(query)}&pageSize=5`;
    
    const response = await fetch(searchUrl);

    if (!response.ok) {
      throw new Error('USDA API error: ' + response.statusText);
    }

    const data = await response.json();

    if (!data.foods || data.foods.length === 0) {
      return new Response(
        JSON.stringify({ 
          found: false, 
          message: `No nutrition information found for "${query}".` 
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Process results
    const nutritionData = data.foods.slice(0, 5).map((food: any) => {
      const nutrients = food.foodNutrients || [];
      
      // Extract key nutrients
      const getNutrient = (name: string) => {
        const nutrient = nutrients.find((n: any) => 
          n.nutrientName?.toLowerCase().includes(name.toLowerCase())
        );
        return nutrient ? {
          value: nutrient.value || 0,
          unit: nutrient.unitName || ''
        } : null;
      };

      return {
        name: food.description || food.lowercaseDescription || 'Unknown',
        fdcId: food.fdcId,
        dataType: food.dataType,
        calories: getNutrient('energy') || getNutrient('calories'),
        protein: getNutrient('protein'),
        fat: getNutrient('total fat') || getNutrient('fat'),
        carbs: getNutrient('carbohydrate'),
        fiber: getNutrient('fiber'),
        sugar: getNutrient('sugars'),
        sodium: getNutrient('sodium'),
        cholesterol: getNutrient('cholesterol'),
        servingSize: food.servingSize ? {
          value: food.servingSize,
          unit: food.servingSizeUnit || 'g'
        } : null
      };
    });

    console.log('[NUTRITION] Found', nutritionData.length, 'food items');

    return new Response(
      JSON.stringify({ 
        success: true, 
        data: nutritionData,
        query: query,
        totalResults: data.totalHits || nutritionData.length
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('[NUTRITION] Error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error occurred',
        message: 'Failed to lookup nutrition information. The USDA API may be temporarily unavailable.'
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});