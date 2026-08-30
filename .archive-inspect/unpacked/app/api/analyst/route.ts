import { generateText, gateway } from "ai"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { message, city, context } = await request.json()
    if (typeof message !== "string" || !message.trim()) return NextResponse.json({ error: "Message is required" }, { status: 400 })
    if (!process.env.AI_GATEWAY_API_KEY) return NextResponse.json({ fallback: true })
    const result = await generateText({
      model: gateway("openai/gpt-4o-mini"),
      system: `You are a concise urban flood operations analyst. Answer in the user's language when possible. Selected city: ${city}. Current nowcast context: ${context}. Never invent live sensor readings.`,
      prompt: message.trim(),
    })
    return NextResponse.json({ text: result.text })
  } catch {
    return NextResponse.json({ fallback: true })
  }
}
