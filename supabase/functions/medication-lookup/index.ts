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
    const { medicationName } = await req.json();

    if (!medicationName) {
      throw new Error('Medication name is required');
    }

    console.log('[MED-LOOKUP] Looking up medication:', medicationName);

    // Query OpenFDA API
    const searchUrl = `https://api.fda.gov/drug/label.json?search=openfda.brand_name:"${encodeURIComponent(medicationName)}"&limit=1`;
    
    const response = await fetch(searchUrl);

    if (!response.ok) {
      if (response.status === 404) {
        return new Response(
          JSON.stringify({ 
            found: false, 
            message: `No information found for "${medicationName}" in the FDA database.` 
          }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      throw new Error('FDA API error: ' + response.statusText);
    }

    const data = await response.json();

    if (!data.results || data.results.length === 0) {
      return new Response(
        JSON.stringify({ 
          found: false, 
          message: `No information found for "${medicationName}".` 
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const drugInfo = data.results[0];

    // Extract key information
    const medicationInfo = {
      found: true,
      brandName: drugInfo.openfda?.brand_name?.[0] || medicationName,
      genericName: drugInfo.openfda?.generic_name?.[0] || 'Not specified',
      purpose: drugInfo.purpose?.[0] || drugInfo.indications_and_usage?.[0] || 'Not specified',
      warnings: drugInfo.warnings?.[0] || 'See full prescribing information',
      dosage: drugInfo.dosage_and_administration?.[0] || 'Consult healthcare provider',
      sideEffects: drugInfo.adverse_reactions?.[0] || 'See full prescribing information',
      manufacturer: drugInfo.openfda?.manufacturer_name?.[0] || 'Not specified',
      activeIngredients: drugInfo.active_ingredient || [],
      interactions: drugInfo.drug_interactions?.[0] || 'Consult healthcare provider'
    };

    console.log('[MED-LOOKUP] Found medication info for:', medicationInfo.brandName);

    return new Response(
      JSON.stringify({ 
        success: true, 
        data: medicationInfo 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('[MED-LOOKUP] Error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error occurred',
        message: 'Failed to lookup medication information. The FDA API may be temporarily unavailable.'
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});