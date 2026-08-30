import { generateText, gateway } from "ai"
import { NextResponse } from "next/server"

export const runtime = "nodejs"

const FLOODGUARD_CONTEXT = {
  city: "Mumbai Metropolitan Region",
  nowcast: "Moderate monsoon activity. Ward-level rainfall intensity is elevated in 3 zones.",
  corridors: ["Sion-Panvel Highway", "Kurla Creek Road", "Western Express Highway"],
  safeRoutes: ["Route A: 18 min via Eastern Express Highway", "Route B: 24 min via JVLR"],
  advisories: ["Avoid low-lying underpasses", "Keep emergency channels open", "Verify road closures before dispatch"],
} as const

function fallbackAnswer(message: string) {
  const normalized = message.toLowerCase()
  if (normalized.includes("route") || normalized.includes("travel") || normalized.includes("road")) {
    return "Safe Routes is showing Route A as the fastest available corridor at 18 minutes. Avoid the Kurla Creek Road closure and verify conditions before dispatch."
  }
  if (normalized.includes("rain") || normalized.includes("flood") || normalized.includes("nowcast")) {
    return "Nowcast indicates moderate monsoon activity with elevated rainfall intensity in three zones. Monitor the orange advisory areas and keep response teams ready."
  }
  if (normalized.includes("emergency") || normalized.includes("rescue")) {
    return "For an active emergency, open Emergency Center to broadcast an alert, coordinate responders, and call the municipal control room."
  }
  return "I can help with safe routes, nowcast conditions, drainage status, reports, and emergency coordination. What would you like to check?"
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { message?: unknown }
    if (typeof body.message !== "string" || body.message.trim().length === 0) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 })
    }

    const message = body.message.trim().slice(0, 1200)
    if (!process.env.AI_GATEWAY_API_KEY) {
      return NextResponse.json({ text: fallbackAnswer(message), fallback: true })
    }

    const result = await generateText({
      model: gateway("openai/gpt-4o-mini"),
      system: `You are FloodGuard Operations Assistant for municipal flood response. Be concise, practical, and answer in the user's language when possible. Never claim live data or invent sensor readings. Use only this typed local operational context: ${JSON.stringify(FLOODGUARD_CONTEXT)}. If the user reports immediate danger, tell them to contact local emergency services and use Emergency Center.`,
      prompt: message,
    })

    return NextResponse.json({ text: result.text, fallback: false })
  } catch {
    return NextResponse.json({ text: fallbackAnswer("general"), fallback: true })
  }
}
