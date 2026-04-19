import Anthropic from "@anthropic-ai/sdk";
import type { NextRequest } from "next/server";
import { scrape } from "@/lib/scrape";
import { SYSTEM_PROMPT, buildUserMessage } from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 60;

type Hook = {
  quote: string;
  observation: string;
  angle: string;
  subject: string;
  body: string;
  reply_likelihood: number;
  reply_critique: string;
};

type ModelOutput = { summary: string; hooks: Hook[] };

const MODEL = "claude-sonnet-4-6";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const { url, offering, senderName, apiKey } = (body ?? {}) as {
    url?: string;
    offering?: string;
    senderName?: string;
    apiKey?: string;
  };

  if (!url || typeof url !== "string") return json({ error: "url required" }, 400);
  if (!offering || typeof offering !== "string")
    return json({ error: "offering required — describe what you sell" }, 400);
  if (!apiKey || typeof apiKey !== "string" || !apiKey.startsWith("sk-ant-"))
    return json({ error: "Anthropic API key required (starts with sk-ant-)" }, 400);

  let scraped;
  try {
    scraped = await scrape(url);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return json({ error: `Could not load ${url}: ${message}` }, 422);
  }

  if (scraped.text.length < 120) {
    return json(
      {
        error:
          "Page loaded but had too little text to extract hooks. Try a deeper page (about, blog post, product page) rather than a JavaScript-heavy home page.",
        scrape: scraped,
      },
      422,
    );
  }

  const client = new Anthropic({ apiKey });

  let response;
  try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: 2400,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: buildUserMessage({
            scrape: scraped,
            offering,
            senderName: senderName || "",
          }),
        },
      ],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return json({ error: `Anthropic API error: ${message}` }, 502);
  }

  const textBlock = response.content.find((b) => b.type === "text");
  const raw = textBlock && textBlock.type === "text" ? textBlock.text : "";
  const parsed = extractJson(raw);
  if (!parsed) {
    return json(
      { error: "Model returned unparseable output", raw: raw.slice(0, 2000) },
      502,
    );
  }

  const validated = validateAndGround(parsed, scraped.text);

  return json({
    model: MODEL,
    source: {
      url: scraped.finalUrl,
      title: scraped.title,
      description: scraped.description,
      textPreview: scraped.text.slice(0, 600),
    },
    summary: validated.summary,
    hooks: validated.hooks,
    usage: {
      input_tokens: response.usage.input_tokens,
      output_tokens: response.usage.output_tokens,
    },
  });
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function extractJson(raw: string): ModelOutput | null {
  const trimmed = raw.trim();
  const attempts = [trimmed];

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) attempts.push(fenced[1].trim());

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    attempts.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of attempts) {
    try {
      const parsed = JSON.parse(candidate) as ModelOutput;
      if (Array.isArray(parsed.hooks)) return parsed;
    } catch {
      /* try next */
    }
  }
  return null;
}

function validateAndGround(output: ModelOutput, sourceText: string) {
  const normalizedSource = normalizeForMatch(sourceText);
  const grounded: (Hook & { grounded: boolean })[] = [];
  for (const hook of output.hooks ?? []) {
    const quote = (hook.quote || "").trim();
    const normalizedQuote = normalizeForMatch(quote);
    const isGrounded = quote.length >= 8 && normalizedSource.includes(normalizedQuote);
    grounded.push({
      ...hook,
      quote,
      grounded: isGrounded,
    });
  }
  return {
    summary: (output.summary || "").trim(),
    hooks: grounded,
  };
}

function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
