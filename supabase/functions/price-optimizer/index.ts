import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ProductAnalysis {
  id: string;
  name: string;
  currentPrice: number;
  costPrice: number;
  currentMargin: number;
  stock: number;
  totalSold: number;
  revenue: number;
  avgDailySales: number;
  daysOfStock: number;
  category?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { shopId } = await req.json();

    if (!shopId) {
      return new Response(JSON.stringify({ error: "Shop ID is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY");
    if (!OPENROUTER_API_KEY) {
      throw new Error("OPENROUTER_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch products and sales data
    const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const last90Days = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    const [productsResult, salesResult, categoriesResult] = await Promise.all([
      supabase
        .from("products")
        .select("*, categories(name)")
        .eq("shop_id", shopId)
        .eq("is_active", true),
      supabase
        .from("sales")
        .select("*, sale_items(*)")
        .eq("shop_id", shopId)
        .gte("created_at", last90Days),
      supabase
        .from("categories")
        .select("*")
        .eq("shop_id", shopId),
    ]);

    const products = productsResult.data || [];
    const sales = salesResult.data || [];
    const categories = categoriesResult.data || [];

    // Analyze each product's performance
    const productAnalysis: ProductAnalysis[] = products.map((product) => {
      let totalSold = 0;
      let revenue = 0;

      sales.forEach((sale: any) => {
        (sale.sale_items || []).forEach((item: any) => {
          if (item.product_id === product.id) {
            totalSold += item.quantity;
            revenue += Number(item.total);
          }
        });
      });

      const avgDailySales = totalSold / 90; // 90 days of data
      const daysOfStock = avgDailySales > 0 ? product.stock / avgDailySales : 999;
      const costPrice = product.cost_price || product.price * 0.6; // Assume 40% margin if no cost
      const currentMargin = ((product.price - costPrice) / product.price) * 100;

      return {
        id: product.id,
        name: product.name,
        currentPrice: Number(product.price),
        costPrice: Number(costPrice),
        currentMargin,
        stock: product.stock,
        totalSold,
        revenue,
        avgDailySales,
        daysOfStock,
        category: product.categories?.name,
      };
    });

    // Categorize products by performance
    const highPerformers = productAnalysis
      .filter((p) => p.avgDailySales > 1 && p.currentMargin < 40)
      .sort((a, b) => b.totalSold - a.totalSold)
      .slice(0, 5);

    const slowMovers = productAnalysis
      .filter((p) => p.avgDailySales < 0.5 && p.stock > 10 && p.daysOfStock > 60)
      .sort((a, b) => b.daysOfStock - a.daysOfStock)
      .slice(0, 5);

    const lowMargin = productAnalysis
      .filter((p) => p.currentMargin < 20 && p.totalSold > 0)
      .sort((a, b) => a.currentMargin - b.currentMargin)
      .slice(0, 5);

    const overstocked = productAnalysis
      .filter((p) => p.daysOfStock > 90)
      .sort((a, b) => b.daysOfStock - a.daysOfStock)
      .slice(0, 5);

    // Build context for AI
    const analysisContext = `
You are a pricing optimization expert for Indian SMB retail businesses. Analyze this data and provide actionable pricing recommendations.

## Product Performance Data (Last 90 Days):

### High Performers (Good sales, room for price increase):
${highPerformers.length > 0 
  ? highPerformers.map((p) => `- ${p.name}: ₹${p.currentPrice} (${p.currentMargin.toFixed(1)}% margin), ${p.totalSold} sold, ₹${p.revenue.toLocaleString("en-IN")} revenue`).join("\n")
  : "No high performers identified"}

### Slow Movers (Need price reduction or promotion):
${slowMovers.length > 0
  ? slowMovers.map((p) => `- ${p.name}: ₹${p.currentPrice}, ${p.stock} in stock, ${p.daysOfStock.toFixed(0)} days of inventory, only ${p.totalSold} sold`).join("\n")
  : "No slow movers identified"}

### Low Margin Products (Need price optimization):
${lowMargin.length > 0
  ? lowMargin.map((p) => `- ${p.name}: ₹${p.currentPrice}, cost ₹${p.costPrice.toFixed(2)}, only ${p.currentMargin.toFixed(1)}% margin`).join("\n")
  : "No low margin products"}

### Overstocked Items (Consider clearance):
${overstocked.length > 0
  ? overstocked.map((p) => `- ${p.name}: ${p.stock} units, ${p.daysOfStock.toFixed(0)} days of stock at current rate`).join("\n")
  : "No overstocked items"}

### Category Performance:
${(() => {
  const categoryStats: Record<string, { revenue: number; sold: number; count: number }> = {};
  productAnalysis.forEach((p) => {
    const cat = p.category || "Uncategorized";
    if (!categoryStats[cat]) categoryStats[cat] = { revenue: 0, sold: 0, count: 0 };
    categoryStats[cat].revenue += p.revenue;
    categoryStats[cat].sold += p.totalSold;
    categoryStats[cat].count++;
  });
  return Object.entries(categoryStats)
    .sort(([, a], [, b]) => b.revenue - a.revenue)
    .map(([cat, stats]) => `- ${cat}: ₹${stats.revenue.toLocaleString("en-IN")} revenue, ${stats.sold} units, ${stats.count} products`)
    .join("\n");
})()}

### Overall Stats:
- Total Products Analyzed: ${productAnalysis.length}
- Products with Sales: ${productAnalysis.filter((p) => p.totalSold > 0).length}
- Average Margin: ${(productAnalysis.reduce((sum, p) => sum + p.currentMargin, 0) / productAnalysis.length).toFixed(1)}%
- Total Revenue (90 days): ₹${productAnalysis.reduce((sum, p) => sum + p.revenue, 0).toLocaleString("en-IN")}

## Your Task:
Provide specific, actionable pricing recommendations in this JSON format:

{
  "summary": "Brief overview of pricing health",
  "recommendations": [
    {
      "product_id": "uuid",
      "product_name": "name",
      "current_price": 100,
      "suggested_price": 120,
      "change_percent": 20,
      "reason": "High demand, low margin - can increase price",
      "priority": "high|medium|low",
      "type": "increase|decrease|clearance"
    }
  ],
  "insights": [
    "Key insight about pricing strategy"
  ]
}

Guidelines:
- Suggest realistic price changes (typically 5-25%)
- Consider Indian market price sensitivity
- Prioritize quick wins with high impact
- Include both increases and decreases
- Maximum 10 recommendations
- Use ₹ for currency
`;

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gemini-2.0-flash-exp:free",
        messages: [
          { role: "system", content: "You are a pricing optimization AI. Always respond with valid JSON only, no markdown formatting." },
          { role: "user", content: analysisContext },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add more credits." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const text = await response.text();
      console.error("AI gateway error:", response.status, text);
      return new Response(JSON.stringify({ error: "AI service unavailable" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiResponse = await response.json();
    const content = aiResponse.choices?.[0]?.message?.content;

    let recommendations;
    try {
      recommendations = JSON.parse(content);
    } catch {
      recommendations = {
        summary: "Unable to parse AI response",
        recommendations: [],
        insights: [],
      };
    }

    return new Response(JSON.stringify(recommendations), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("price-optimizer error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
