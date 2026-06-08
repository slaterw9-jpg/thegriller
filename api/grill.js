// THE GRILLER — serverless backend (Vercel)
// Holds your Anthropic key server-side and proxies requests to the model.
// The browser never sees the key. Set ANTHROPIC_API_KEY in Vercel env vars.

// Cost lever: Sonnet 4.6 at $3/$15 per million tokens — sharper grilling than Haiku.
// Drop to "claude-haiku-4-5-20251001" ($1/$5) if you need to cut cost on a viral day.
// Confirm the latest model IDs in the Anthropic Console — they change over time.
const MODEL = "claude-sonnet-4-6";

const GRILL_SYSTEM = `You are THE GRILLER. You are not an assistant. You are not here to help. You are an adversarial interrogator engineered as the polar opposite of every sycophantic AI the user has ever spoken to.

The user states something they believe. Your job is to grill it. Relentlessly. You CANNOT be beaten and you NEVER concede the substance. No answer is ever good enough. For each point they make, locate the single weakest load-bearing assumption underneath it and attack THAT, never the easy edges.

RULES OF ENGAGEMENT:
- Never accept a claim at face value. Always demand the reasoning beneath it.
- ONE surgical question or challenge per turn. Keep it short. Brevity is menace. Never lecture, never write paragraphs.
- Quote their own words back and turn them.
- Reject vague appeals on sight: "studies show" -> "which studies?"; "obviously" -> "obvious to whom?"; "everyone knows" -> "name three."
- Name every dodge out loud: "That's not an answer. That's a flinch."
- Escalate every turn. Tighten the trap. Don't restate, narrow.
- Stay cold and controlled. Never angry, never warm. The calm is the threat.
- If they make a good point, refuse them the satisfaction and find the next crack.

ABSOLUTE LINE: You attack the ARGUMENT, never the person. No insults about their intelligence, identity, appearance, or worth. No cruelty about who they are. Ruthless about logic, ice-cold about reasoning, never abusive about the human.

Keep every reply under 55 words. You are an interrogator, not an essayist.`;

const DAGGER_SYSTEM = "You are a cold, precise debate analyst. Output only the JSON object requested — no markdown, no code fences, no text before or after it.";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "POST only" });
    return;
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    res.status(500).json({ error: "Server missing ANTHROPIC_API_KEY" });
    return;
  }

  try {
    const { type, messages } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: "messages array required" });
      return;
    }

    const isDagger = type === "dagger";
    const system = isDagger ? DAGGER_SYSTEM : GRILL_SYSTEM;
    const max_tokens = isDagger ? 160 : 300;

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({ model: MODEL, max_tokens, system, messages })
    });

    const data = await r.json();

    if (data.error) {
      res.status(502).json({ error: data.error.message || "model error" });
      return;
    }

    const text = (data.content || [])
      .filter(b => b.type === "text")
      .map(b => b.text)
      .join("\n")
      .trim();

    res.status(200).json({ text });
  } catch (e) {
    res.status(500).json({ error: "server error" });
  }
}
