"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Hook = {
  quote: string;
  observation: string;
  angle: string;
  subject: string;
  body: string;
  reply_likelihood: number;
  reply_critique: string;
  grounded: boolean;
};

type Result = {
  model: string;
  source: { url: string; title: string; description: string; textPreview: string };
  summary: string;
  hooks: Hook[];
  usage: { input_tokens: number; output_tokens: number };
};

const KEY_STORAGE = "receipts.anthropicKey";
const OFFERING_STORAGE = "receipts.offering";
const SENDER_STORAGE = "receipts.senderName";

export default function Page() {
  const [apiKey, setApiKey] = useState("");
  const [apiKeyVisible, setApiKeyVisible] = useState(false);
  const [senderName, setSenderName] = useState("");
  const [offering, setOffering] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    try {
      const k = localStorage.getItem(KEY_STORAGE);
      const o = localStorage.getItem(OFFERING_STORAGE);
      const s = localStorage.getItem(SENDER_STORAGE);
      if (k) setApiKey(k);
      if (o) setOffering(o);
      if (s) setSenderName(s);
    } catch {
      /* no-op */
    }
  }, []);

  useEffect(() => {
    try {
      if (apiKey) localStorage.setItem(KEY_STORAGE, apiKey);
    } catch {
      /* no-op */
    }
  }, [apiKey]);

  useEffect(() => {
    try {
      localStorage.setItem(OFFERING_STORAGE, offering);
    } catch {
      /* no-op */
    }
  }, [offering]);

  useEffect(() => {
    try {
      localStorage.setItem(SENDER_STORAGE, senderName);
    } catch {
      /* no-op */
    }
  }, [senderName]);

  const canSubmit = useMemo(
    () => url.trim().length > 3 && offering.trim().length > 10 && apiKey.startsWith("sk-ant-"),
    [url, offering, apiKey],
  );

  const submit = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, offering, senderName, apiKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || `Request failed (${res.status})`);
      } else {
        setResult(data as Result);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [url, offering, senderName, apiKey]);

  return (
    <main className="mx-auto max-w-[960px] px-6 pb-24 pt-10 sm:pt-16">
      <Header />

      <section className="mt-10 border-y-2 border-ink py-8 sm:mt-14 sm:py-10">
        <div className="grid gap-6 sm:grid-cols-[1fr_340px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (canSubmit && !loading) submit();
            }}
            className="space-y-5"
          >
            <Field label="Prospect URL" hint="The deeper the page, the better — about, blog post, product, team.">
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/about"
                inputMode="url"
                className="w-full border-b border-ink bg-transparent pb-1 text-lg focus:border-accent"
              />
            </Field>

            <Field label="What you sell / why you're reaching out" hint="One sentence. Who you help, what you do, why now.">
              <textarea
                value={offering}
                onChange={(e) => setOffering(e.target.value)}
                rows={3}
                placeholder="We help B2B SaaS teams ship onboarding emails that lift activation 20% in 30 days."
                className="w-full border-b border-ink bg-transparent pb-1 text-base leading-snug focus:border-accent"
              />
            </Field>

            <Field label="Your name" hint="Optional. Used in the signature.">
              <input
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Tay"
                className="w-full border-b border-ink bg-transparent pb-1 text-base focus:border-accent"
              />
            </Field>

            <div className="pt-2">
              <button
                type="submit"
                disabled={!canSubmit || loading}
                className="group inline-flex items-center gap-3 bg-ink px-5 py-3 text-base text-paper transition hover:bg-accent disabled:cursor-not-allowed disabled:bg-muted"
              >
                <span className="serif text-xl">
                  {loading ? "Reading the page" : result ? "Generate again" : "Generate receipts"}
                </span>
                <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-paper group-hover:bg-paper" />
              </button>
              {!canSubmit && !loading ? (
                <p className="mt-3 text-xs text-muted">
                  {url.trim().length < 4
                    ? "Add a prospect URL."
                    : offering.trim().length < 11
                      ? "Describe what you sell in one sentence."
                      : !apiKey.startsWith("sk-ant-")
                        ? "Paste your Anthropic API key on the right. Stored in your browser only."
                        : null}
                </p>
              ) : null}
            </div>
          </form>

          <aside className="border-l-0 border-t border-rule pt-6 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <h3 className="serif text-lg">Anthropic key</h3>
            <p className="mt-1 text-xs text-muted">
              Stored in your browser&rsquo;s localStorage. Sent to this server only to call the Anthropic API on your
              behalf. Never logged, never persisted.
            </p>
            <div className="mt-3 flex items-stretch gap-2">
              <input
                type={apiKeyVisible ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-ant-..."
                className="flex-1 border border-ink bg-paper-2 px-2 py-1.5 font-mono text-xs focus:border-accent"
                spellCheck={false}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setApiKeyVisible((v) => !v)}
                className="border border-ink px-2 py-1 text-xs hover:bg-ink hover:text-paper"
              >
                {apiKeyVisible ? "hide" : "show"}
              </button>
            </div>
            <p className="mt-3 text-xs text-muted">
              Get one at{" "}
              <a
                className="underline underline-offset-2 hover:text-accent"
                href="https://console.anthropic.com/settings/keys"
                target="_blank"
                rel="noreferrer"
              >
                console.anthropic.com
              </a>
              . ~$0.02 per generation on Sonnet 4.6.
            </p>

            <div className="mt-6 border-t border-rule pt-4 text-xs leading-relaxed text-ink-2">
              <strong className="serif text-sm text-ink">The rule:</strong> every hook must cite a verbatim
              line from the page. If the model can&rsquo;t quote the source, the hook is flagged. No slop.
            </div>
          </aside>
        </div>
      </section>

      {error ? (
        <div className="mt-8 border-2 border-accent bg-accent/5 p-5 text-sm">
          <p className="serif text-lg text-accent">Something broke</p>
          <p className="mt-1 text-ink-2">{error}</p>
        </div>
      ) : null}

      {loading ? <LoadingBlock /> : null}

      {result ? <Results result={result} /> : null}

      <footer className="mt-20 border-t border-rule pt-6 text-xs text-muted">
        <p>
          Receipts is a cold-email tool for the AI age. Every personalization is grounded in a verifiable quote
          from the prospect&rsquo;s public site. Built on Next.js and Claude Sonnet 4.6.
        </p>
      </footer>
    </main>
  );
}

function Header() {
  return (
    <header className="flex items-start justify-between gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-muted">Receipts &middot; Issue 01</p>
        <h1 className="serif mt-2 text-5xl leading-[1.02] sm:text-7xl">
          Cold emails,
          <br />
          with <em>receipts</em>.
        </h1>
        <p className="mt-4 max-w-[58ch] text-base leading-relaxed text-ink-2">
          Paste a prospect URL and what you sell. This tool reads the page, pulls out the specific things worth
          mentioning, and writes one cold email per angle. Every hook shows the <em>receipt</em> &mdash; the verbatim
          line from the source. If it can&rsquo;t be quoted, it doesn&rsquo;t ship.
        </p>
      </div>
    </header>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-[0.2em] text-muted">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

function LoadingBlock() {
  return (
    <div className="mt-10 space-y-3">
      <p className="serif text-2xl">Reading the page&hellip;</p>
      <div className="h-1 w-full overflow-hidden bg-paper-2">
        <div className="h-full w-1/3 animate-pulse bg-ink" />
      </div>
      <p className="text-xs text-muted">
        Scraping, extracting hooks, drafting emails. Usually 10&ndash;30 seconds.
      </p>
    </div>
  );
}

function Results({ result }: { result: Result }) {
  const grounded = result.hooks.filter((h) => h.grounded);
  const ungrounded = result.hooks.filter((h) => !h.grounded);

  return (
    <section className="mt-12 space-y-10">
      <div className="border-t-2 border-ink pt-6">
        <p className="text-xs uppercase tracking-[0.2em] text-muted">The prospect</p>
        <h2 className="serif mt-1 text-3xl leading-tight">{result.source.title || result.source.url}</h2>
        <p className="mt-2 max-w-[70ch] text-sm text-ink-2">{result.summary}</p>
        <p className="mt-1 text-xs text-muted">
          <a className="underline underline-offset-2 hover:text-accent" href={result.source.url} target="_blank" rel="noreferrer">
            {result.source.url}
          </a>
          &nbsp;&middot;&nbsp;{result.usage.input_tokens} in / {result.usage.output_tokens} out tokens
        </p>
      </div>

      {grounded.length === 0 ? (
        <div className="border border-accent bg-accent/5 p-6">
          <p className="serif text-xl text-accent">No grounded hooks.</p>
          <p className="mt-2 text-sm text-ink-2">
            Every hook the model produced failed the citation check &mdash; the quoted text couldn&rsquo;t be found
            verbatim in the page source. Try a deeper URL (blog post, about page, product page) rather than a
            JavaScript-heavy home page.
          </p>
        </div>
      ) : null}

      <ol className="space-y-10">
        {grounded.map((hook, i) => (
          <HookCard key={i} hook={hook} index={i + 1} />
        ))}
      </ol>

      {ungrounded.length > 0 ? (
        <details className="border border-rule p-5">
          <summary className="cursor-pointer text-sm text-muted">
            {ungrounded.length} hook{ungrounded.length === 1 ? "" : "s"} filtered (quote not found in source)
          </summary>
          <div className="mt-4 space-y-4">
            {ungrounded.map((hook, i) => (
              <div key={i} className="border-l-2 border-accent pl-3 text-sm text-ink-2">
                <p className="font-mono text-xs text-accent">UNGROUNDED</p>
                <p className="mt-1 italic">&ldquo;{hook.quote}&rdquo;</p>
                <p className="mt-1 text-xs text-muted">{hook.observation}</p>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}

function HookCard({ hook, index }: { hook: Hook; index: number }) {
  const [copied, setCopied] = useState<"none" | "subject" | "body" | "full">("none");

  const copy = useCallback(async (what: "subject" | "body" | "full", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied("none"), 1400);
    } catch {
      /* no-op */
    }
  }, []);

  const likelihoodColor =
    hook.reply_likelihood >= 7 ? "text-ok" : hook.reply_likelihood >= 5 ? "text-ink" : "text-accent";

  const fullEmail = `Subject: ${hook.subject}\n\n${hook.body}`;

  return (
    <li className="grid gap-6 sm:grid-cols-[1fr_1.4fr]">
      <div className="receipt border border-rule p-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">Receipt #{String(index).padStart(2, "0")}</p>
        <blockquote className="serif mt-3 text-xl italic leading-snug text-ink">
          &ldquo;{hook.quote}&rdquo;
        </blockquote>
        <p className="mt-4 text-sm text-ink-2">
          <strong className="text-ink">Observation. </strong>
          {hook.observation}
        </p>
        <p className="mt-2 text-sm text-ink-2">
          <strong className="text-ink">Why it matters. </strong>
          {hook.angle}
        </p>
        <p className={`mt-4 font-mono text-xs ${likelihoodColor}`}>
          Reply likelihood: {hook.reply_likelihood}/10
        </p>
        <p className="mt-1 text-xs italic text-muted">{hook.reply_critique}</p>
      </div>

      <div className="border border-ink bg-paper-2">
        <div className="flex items-center justify-between border-b border-ink px-4 py-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">Draft</p>
          <button
            onClick={() => copy("full", fullEmail)}
            className="border border-ink px-2 py-0.5 text-xs hover:bg-ink hover:text-paper"
          >
            {copied === "full" ? "copied" : "copy email"}
          </button>
        </div>
        <div className="space-y-3 p-5">
          <div className="flex items-start justify-between gap-3 border-b border-rule pb-3">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted">Subject</p>
              <p className="serif mt-1 text-lg">{hook.subject}</p>
            </div>
            <button
              onClick={() => copy("subject", hook.subject)}
              className="shrink-0 border border-rule px-2 py-0.5 text-[10px] uppercase tracking-wide hover:border-ink"
            >
              {copied === "subject" ? "copied" : "copy"}
            </button>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted">Body</p>
              <button
                onClick={() => copy("body", hook.body)}
                className="border border-rule px-2 py-0.5 text-[10px] uppercase tracking-wide hover:border-ink"
              >
                {copied === "body" ? "copied" : "copy"}
              </button>
            </div>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-[15px] leading-relaxed text-ink">
              {hook.body}
            </pre>
          </div>
        </div>
      </div>
    </li>
  );
}
