import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

interface SuggestedAction {
  type: "CALL" | "EMAIL" | "MEETING" | "TASK" | "FOLLOW_UP";
  subject: string;
  description: string;
  urgency: "high" | "medium" | "low";
  suggestedDays?: number; // days from now to set as due date
}

export async function POST(request: NextRequest) {
  try {
    const { noteContent, companyName, existingActivities } = await request.json();

    if (!noteContent || !noteContent.trim()) {
      return NextResponse.json(
        { error: "Note content is required" },
        { status: 400 }
      );
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "AI features are not configured. Please set ANTHROPIC_API_KEY." },
        { status: 503 }
      );
    }

    const anthropic = new Anthropic({ apiKey });

    const recentActivitiesContext = existingActivities?.length
      ? `\nRECENT ACTIVITIES ON THIS COMPANY:\n${existingActivities
          .slice(0, 5)
          .map((a: { type: string; subject: string }) => `- ${a.type}: ${a.subject}`)
          .join("\n")}`
      : "";

    const prompt = `You are an intelligent CRM assistant for a UK B2B sales team. A user has just added a note to a company record. Analyse the note and suggest practical follow-up actions.

COMPANY: ${companyName || "Unknown"}
${recentActivitiesContext}

NOTE JUST ADDED:
"${noteContent}"

---

Based on this note, suggest 1-3 follow-up actions. Each action should be one of these types:
- CALL: Phone call to make
- EMAIL: Email to send
- MEETING: Meeting to schedule
- TASK: Internal task to complete
- FOLLOW_UP: General follow-up reminder

For each action, assess urgency:
- high: Should be done within 1-2 days
- medium: Should be done within 3-5 days
- low: Can wait a week or more

Only suggest actions that are clearly implied by the note. Don't invent actions that aren't warranted. If the note is purely informational with no clear next step, return an empty array.

Respond ONLY with valid JSON (no markdown, no explanation):
{
  "actions": [
    {
      "type": "CALL|EMAIL|MEETING|TASK|FOLLOW_UP",
      "subject": "Short, clear action title",
      "description": "Brief description of what to do and why",
      "urgency": "high|medium|low",
      "suggestedDays": 1
    }
  ],
  "reasoning": "One sentence explaining your analysis"
}`;

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 800,
      messages: [{ role: "user", content: prompt }],
    });

    const text = message.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");

    try {
      const parsed = JSON.parse(text);
      return NextResponse.json(parsed);
    } catch {
      console.error("Failed to parse AI response:", text);
      return NextResponse.json(
        { actions: [], reasoning: "Could not parse AI response" },
        { status: 200 }
      );
    }
  } catch (error) {
    console.error("Error suggesting actions:", error);
    return NextResponse.json(
      { error: "Failed to generate suggestions" },
      { status: 500 }
    );
  }
}
