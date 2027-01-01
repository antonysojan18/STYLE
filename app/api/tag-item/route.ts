import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import type { DbCategory, DbFormality } from "@/types/wardrobe";

const VALID_CATEGORIES: DbCategory[] = ["top", "bottom", "outerwear", "footwear", "accessory"];
const VALID_FORMALITIES: DbFormality[] = ["casual", "smart_casual", "formal", "gym", "lounge"];

interface TagResponse {
  name: string;
  category: DbCategory;
  colors: string[];
  warmth_score: number;
  formality: DbFormality;
}

function sanitizeTagPayload(raw: Record<string, unknown>): TagResponse {
  const category = VALID_CATEGORIES.includes(raw.category as DbCategory)
    ? (raw.category as DbCategory)
    : "top";
  const formality = VALID_FORMALITIES.includes(raw.formality as DbFormality)
    ? (raw.formality as DbFormality)
    : "smart_casual";
  const warmth = Math.min(5, Math.max(1, Math.round(Number(raw.warmth_score ?? 2))));
  const colors = Array.isArray(raw.colors)
    ? raw.colors.map((c) => String(c).trim()).filter(Boolean).slice(0, 3)
    : ["Warm oat"];

  return {
    name: String(raw.name ?? "Merino knit polo").trim() || "Merino knit polo",
    category,
    colors: colors.length > 0 ? colors : ["Warm oat"],
    warmth_score: Number.isFinite(warmth) ? warmth : 2,
    formality,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      imageBase64?: string;
      imageUrl?: string;
      mimeType?: string;
    };

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        fallback: true,
        item: {
          name: "Merino knit polo",
          category: "top",
          colors: ["Oatmeal", "Warm stone"],
          warmth_score: 3,
          formality: "smart_casual",
        } satisfies TagResponse,
      });
    }

    let base64Data = body.imageBase64?.trim() ?? "";
    let mimeType = body.mimeType?.trim() || "image/webp";

    if (!base64Data && body.imageUrl) {
      const imgResponse = await fetch(body.imageUrl);
      if (!imgResponse.ok) {
        return NextResponse.json(
          { error: "Failed to fetch image from provided URL." },
          { status: 400 },
        );
      }
      const arrayBuffer = await imgResponse.arrayBuffer();
      base64Data = Buffer.from(arrayBuffer).toString("base64");
      mimeType = imgResponse.headers.get("content-type") || "image/webp";
    }

    if (!base64Data) {
      return NextResponse.json(
        { error: "Provide imageBase64 or imageUrl to analyze." },
        { status: 400 },
      );
    }

    const cleanBase64 = base64Data.includes(",") ? (base64Data.split(",")[1] ?? "") : base64Data;
    const ai = new GoogleGenAI({ apiKey });

    const prompt = `You are a menswear wardrobe archivist. Analyze this clothing/accessory photo and return STRICT JSON (no markdown fences, no extra text) matching this exact schema:
{
  "name": "Short descriptive menswear item name",
  "category": "top | bottom | outerwear | footwear | accessory",
  "colors": ["primary color", "secondary color"],
  "warmth_score": 1-5,
  "formality": "casual | smart_casual | formal | gym | lounge"
}
Rules:
- warmth_score must be an integer 1 (ultralight/summer) to 5 (heavy winter).
- colors should be concise editorial color names (e.g. "Midnight navy", "Warm stone", "Soft cream").`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: cleanBase64,
                mimeType,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text?.trim() ?? "";
    const jsonText = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;

    return NextResponse.json({
      fallback: false,
      item: sanitizeTagPayload(parsed),
    });
  } catch (error) {
    console.error("Error in /api/tag-item:", error);
    return NextResponse.json({
      fallback: true,
      item: {
        name: "Cotton oxford shirt",
        category: "top",
        colors: ["Pale blue"],
        warmth_score: 2,
        formality: "smart_casual",
      } satisfies TagResponse,
    });
  }
}
