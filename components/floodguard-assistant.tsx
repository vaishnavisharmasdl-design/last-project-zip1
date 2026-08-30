"use client"

import { FormEvent, useEffect, useRef, useState } from "react"
import { Bot, Mic, MicOff, Send, Volume2, VolumeX, X } from "lucide-react"

interface AssistantMessage {
  id: string
  role: "user" | "assistant"
  text: string
}

const starterMessages: AssistantMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    text: "Namaste. I am the FloodGuard Operations Assistant. Ask me about safe routes, rainfall nowcast, drainage status, reports, or emergency coordination.",
  },
]

const quickPrompts = ["Which route is safest?", "Summarize the nowcast", "What roads are blocked?"]

function localFallback(message: string) {
  const normalized = message.toLowerCase()
  if (normalized.includes("route") || normalized.includes("road") || normalized.includes("travel")) return "Safe Routes shows Route A as the fastest available corridor at 18 minutes. Avoid the Kurla Creek Road closure and verify conditions before dispatch."
  if (normalized.includes("rain") || normalized.includes("flood") || normalized.includes("nowcast")) return "Nowcast indicates moderate monsoon activity with elevated rainfall intensity in three zones. Monitor orange advisory areas and keep response teams ready."
  if (normalized.includes("emergency") || normalized.includes("rescue")) return "For active danger, open Emergency Center, coordinate responders, and contact local emergency services."
  return "I can help with safe routes, nowcast conditions, drainage status, reports, and emergency coordination."
}

export function FloodGuardAssistant() {
  const [open, setOpen] = useState(true)
  const [input, setInput] = useState("")
  const [messages, setMessages] = useState(starterMessages)
  const [loading, setLoading] = useState(false)
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [voiceStatus, setVoiceStatus] = useState("Voice input ready")
  const recognitionRef = useRef<{ start: () => void; stop: () => void; lang: string; interimResults: boolean; continuous: boolean; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null } | null>(null)

  useEffect(() => {
    const speechWindow = window as unknown as { SpeechRecognition?: new () => NonNullable<typeof recognitionRef.current>; webkitSpeechRecognition?: new () => NonNullable<typeof recognitionRef.current> }
    const SpeechRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setVoiceStatus("Voice input is not supported in this browser")
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = "en-IN"
    recognition.interimResults = false
    recognition.continuous = false
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0]?.transcript ?? "").join(" ").trim()
      if (transcript) {
        setInput((current) => current ? `${current} ${transcript}` : transcript)
        setVoiceStatus("Voice captured. Press Send")
      }
    }
    recognition.onerror = (event) => {
      setListening(false)
      setVoiceStatus(event.error === "not-allowed" ? "Microphone permission blocked" : "Voice input unavailable")
    }
    recognition.onend = () => setListening(false)
    recognitionRef.current = recognition
  }, [])

  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
  }

  const submit = async (event?: FormEvent) => {
    event?.preventDefault()
    const message = input.trim()
    if (!message || loading) return
    setInput("")
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", text: message }])
    setLoading(true)
    try {
      const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) })
      const data = (await response.json()) as { text?: string }
      const text = data.text ?? localFallback(message)
      setMessages((current) => [...current, { id: crypto.randomUUID(), role: "assistant", text }])
      speak(text)
    } catch {
      setMessages((current) => [...current, { id: crypto.randomUUID(), role: "assistant", text: "Assistant connection unavailable. Please use the workspace panels or contact the control room." }])
    } finally {
      setLoading(false)
    }
  }

  const toggleListening = () => {
    if (!recognitionRef.current) return
    if (listening) {
      recognitionRef.current.stop()
      setListening(false)
      setVoiceStatus("Voice input stopped")
    } else {
      setVoiceStatus("Allow microphone access, then speak")
      setListening(true)
      try {
        recognitionRef.current.start()
      } catch {
        setListening(false)
        setVoiceStatus("Voice input unavailable")
      }
    }
  }

  return (
    <>
      <button className="assistant-launcher" type="button" onClick={() => setOpen((current) => !current)} aria-label="Open FloodGuard AI Assistant">
        <Bot size={20} />
        <span>Open AI Chat</span>
      </button>
      {open && (
        <aside className="assistant-panel" aria-label="FloodGuard AI Assistant">
          <div className="assistant-header">
            <div className="assistant-title"><span className="assistant-orb"><Bot size={17} /></span><div><strong>Operations Assistant</strong><small>FloodGuard intelligence desk</small></div></div>
            <button className="icon-button" type="button" onClick={() => setOpen(false)} aria-label="Close assistant"><X size={18} /></button>
          </div>
          <div className="assistant-messages">
            {messages.map((message) => <div className={`assistant-message ${message.role}`} key={message.id}><span>{message.text}</span>{message.role === "assistant" && <button className="speak-button" type="button" onClick={() => speak(message.text)} aria-label="Read answer aloud"><Volume2 size={13} /></button>}</div>)}
            {loading && <div className="assistant-message assistant"><span className="typing">Analysing operational context...</span></div>}
          </div>
          <div className="assistant-quick-prompts">{quickPrompts.map((prompt) => <button key={prompt} type="button" onClick={() => setInput(prompt)}>{prompt}</button>)}</div>
          <form className="assistant-composer" onSubmit={submit}>
            <textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask the operations assistant..." rows={2} aria-label="Assistant message" />
            <div className="composer-actions"><button className={`icon-button ${listening ? "is-active" : ""}`} type="button" onClick={toggleListening} aria-label={listening ? "Stop voice input" : "Start voice input"}>{listening ? <MicOff size={17} /> : <Mic size={17} />}</button><span className="voice-status">{listening ? "Listening... speak now" : speaking ? "Speaking..." : voiceStatus}</span>{speaking && <button className="icon-button" type="button" onClick={() => { window.speechSynthesis.cancel(); setSpeaking(false) }} aria-label="Stop speaking"><VolumeX size={17} /></button>}<button className="send-button" type="submit" disabled={loading || !input.trim()} aria-label="Send message"><Send size={17} /></button></div>
          </form>
          <p className="assistant-disclaimer">AI responses support decisions. Verify live conditions before dispatch.</p>
        </aside>
      )}
    </>
  )
}
