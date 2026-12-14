import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { checkRateLimit, redactApiKey } from "@/lib/rateLimit";

interface SummarizeRequestBody {
  question?: string;
  rows?: Record<string, unknown>[];
  schema?: Array<{ name: string; type: string }>;
}

export async function POST(req: NextRequest) {
  try {
    const rate = checkRateLimit(req);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Rate limit exceeded. Please wait a minute before asking another question.",
        },
        {
          status: 429,
          headers: rate.retryAfterSeconds
            ? { "Retry-After": String(rate.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    const body = (await req.json()) as SummarizeRequestBody;
    const question = body.question?.trim();
    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 20) : [];
    const schema = Array.isArray(body.schema) ? body.schema : [];

    if (!question) {
      return NextResponse.json(
        { error: "Missing required field: question" },
        { status: 400 }
      );
    }

    if (question.length > 500) {
      return NextResponse.json(
        { error: "Question must be 500 characters or fewer." },
        { status: 400 }
      );
    }

    if (schema.length > 60) {
      return NextResponse.json(
        { error: "Schema exceeds the maximum limit of 60 columns." },
        { status: 400 }
      );
    }

    if (rows.length === 0) {
      return NextResponse.json({ bullets: [] });
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is missing in .env.local" },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const systemInstruction = [
      "You are a senior business intelligence analyst.",
      "Given the user's original question and the top 20 executed SQL result rows, produce a concise 3-bullet 'Executive Takeaway'.",
      "Rules:",
      "1. Return exactly 3 concise, data-backed bullet strings.",
      "2. Highlight top performers, anomalies/outliers, or actionable business recommendations.",
      "3. Cite exact numbers or categories from the provided rows (use ₹ for Indian Rupee revenue/sales amounts when appropriate).",
      "4. Keep each bullet to 1 crisp sentence.",
    ].join("\n");

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: JSON.stringify({ question, rows }, null, 2),
      config: {
        systemInstruction,
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bullets: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Exactly 3 executive takeaway bullet points.",
            },
          },
          required: ["bullets"],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return NextResponse.json({ bullets: [] });
    }

    const parsed = JSON.parse(rawText) as { bullets?: string[] };
    const bullets = Array.isArray(parsed.bullets)
      ? parsed.bullets.slice(0, 3)
      : [];

    return NextResponse.json({ bullets });
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err);
    const safeMessage = redactApiKey(rawMessage);
    console.error("/api/summarize error:", safeMessage);
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
