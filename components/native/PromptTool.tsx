"use client";

import { useRef, useState } from "react";
import { OfferCard, type PaywallOffer } from "@/components/Paywall";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

type PromptState = "idle" | "working" | "success" | "error";
type PromptError = "invalid" | "network" | "auth" | "limit" | "not-connected" | "rate";

type PromptResult = { image: string; width: number; height: number; credits: number | null };

/** The pricing contract's entry offer: the one-off pack, $4.99 for 120 renders. */
function packOffer(ui: UiStrings): PaywallOffer {
  return {
    id: "pack",
    tierId: "pack",
    button: ui.promptUpButton,
    terms: ui.promptUpTerms,
    href: "/api/pay/checkout?plan=pack",
  };
}

/**
 * The paid written lane (tool spec prompt-face): a description renders on the
 * site's server. Signed-out and free visitors get honest guidance in place;
 * nothing navigates away and the free sliders beside it keep working.
 */
export default function PromptTool({ ui }: { ui: UiStrings }) {
  const [state, setState] = useState<PromptState>("idle");
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState<PromptError | null>(null);
  const [result, setResult] = useState<PromptResult | null>(null);
  const [pct, setPct] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const offer = packOffer(ui);

  async function run() {
    const text = (inputRef.current?.value ?? prompt).trim();
    if (text === "") {
      setError("invalid");
      setState("error");
      inputRef.current?.focus();
      return;
    }
    setState("working");
    setError(null);
    setResult(null);
    setPct(10);
    const timer = window.setInterval(() => setPct((p) => Math.min(88, p + 6)), 500);
    try {
      // A description written before sign-in comes back with the visitor.
      try { window.sessionStorage.setItem("facegen.prompt", text); } catch { /* fresh start */ }
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: text }),
      });
      const body = await response.json().catch(() => null);
      window.clearInterval(timer);
      if (response.ok && body && typeof body.image === "string" && body.image.startsWith("data:image/")) {
        setResult({
          image: body.image,
          width: Number(body.width) || 1024,
          height: Number(body.height) || 1024,
          credits: typeof body.credits_remaining === "number" ? body.credits_remaining : null,
        });
        setPct(100);
        setState("success");
        return;
      }
      if (response.status === 401) setError("auth");
      else if (response.status === 403) setError("limit");
      else if (response.status === 429) setError("rate");
      else if (response.status === 503) setError("not-connected");
      else setError("network");
      setState("error");
    } catch {
      window.clearInterval(timer);
      setError("network");
      setState("error");
    }
  }

  return (
    <section className="ss-tool ss-spec ss-prompt" data-capability="prompt-face" data-operation="tool-spec" data-state={state}>
      <label className="ss-field">
        <span className="ss-field-label">{ui.promptInputLabel}</span>
        <input
          ref={inputRef}
          data-tool-input="prompt"
          type="text"
          placeholder={ui.promptPlaceholder}
          value={prompt}
          onChange={(event) => setPrompt(event.currentTarget.value)}
        />
      </label>
      <p className="ss-hint">{ui.promptNote}</p>
      <button
        type="button"
        className="ss-primary ss-generate"
        data-jtbd-action
        aria-busy={state === "working"}
        onClick={run}
      >
        {ui.promptAction}
      </button>

      <div className="ss-example-row">
        <button
          type="button"
          className="ss-secondary ss-example"
          data-shipsite-example
          onClick={() => {
            setPrompt(ui.promptExampleText);
            if (inputRef.current) inputRef.current.value = ui.promptExampleText;
            setError(null);
            setState("idle");
          }}
        >
          {ui.promptExampleLabel}
        </button>
        <span className="ss-hint" data-shipsite-example-credit>{ui.promptExampleCredit}</span>
      </div>
      {state === "working" ? (
        <div className="ss-wait" role="status">
          <span className="ss-wait-title">{ui.promptWorking}</span>
          <progress max={100} value={pct} aria-label={ui.toolProgressLabel} />
        </div>
      ) : null}
      {state === "error" && error === "invalid" ? <p className="ss-tool-error" role="alert">{ui.promptInvalid}</p> : null}
      {state === "error" && error === "network" ? <p className="ss-tool-error" role="alert">{ui.promptError}</p> : null}
      {state === "error" && error === "rate" ? <p className="ss-tool-error" role="alert">{ui.promptRateLimited}</p> : null}
      {state === "error" && error === "not-connected" ? <p className="ss-tool-error" role="alert">{ui.promptNotConnected}</p> : null}
      {state === "error" && error === "auth" ? (
        <div className="ss-auth-entry">
          <p className="ss-tool-error" role="alert">{ui.promptSignInNote}</p>
          <a className="ss-secondary" data-shipsite-google-login="true" href={`/api/auth/google/start?returnTo=${encodeURIComponent("/")}`}>{ui.promptSignIn}</a>
        </div>
      ) : null}
      {state === "error" && error === "limit" ? (
        <OfferCard
          moment="export"
          offer={offer}
          title={ui.promptUpTitle}
          bullets={[ui.promptUpB1, ui.promptUpB2, ui.promptUpB3]}
          workaround={ui.promptUpWorkaround}
        />
      ) : null}
      {state === "success" && result ? (
        <div className="ss-result" role="status">
          <figure className="ss-result-card">
            <img src={result.image} width={result.width} height={result.height} alt={ui.promptAria} />
            <figcaption className="ss-plate">{ui.promptPlate}</figcaption>
          </figure>
          <div className="ss-result-actions">
            <a className="ss-secondary ss-download" href={result.image} download={`face-prompt-${result.width}x${result.height}.png`}>{ui.toolDownload}</a>
            {result.credits !== null ? <p className="ss-hint">{formatMessage(ui.promptCreditsLeft, { credits: result.credits })}</p> : null}
          </div>
          <details className="ss-tool-data">
            <summary>{ui.toolDataSummary}</summary>
            <pre data-tool-output>{JSON.stringify({ image: result.image, width: result.width, height: result.height })}</pre>
          </details>
        </div>
      ) : null}
    </section>
  );
}
