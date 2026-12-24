"use client";

// The free lane's tool: parameter-driven face generation that runs entirely in
// the visitor's browser (lib/face-engine.ts — deterministic, no upload, no
// network). The DOM contract lives here: data-capability/data-operation on the
// root, data-state for the events kit, data-tool-output on the result part.
import { useCallback, useEffect, useRef, useState } from "react";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";
import { OfferCard } from "@/components/Paywall";
import {
  fileNameFor,
  parseSeed,
  randomSeed,
  renderFace,
  type Age,
  type Emotion,
  type FaceResult,
  type Gender,
} from "@/lib/face-engine";

type ToolState = "idle" | "working" | "success" | "error";

type Option = { value: string; label: string };

const GENDERS: Option[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
];
const AGES: Option[] = [
  { value: "young", label: "Young" },
  { value: "middle", label: "Middle-aged" },
  { value: "old", label: "Old" },
];
const EMOTIONS: Option[] = [
  { value: "neutral", label: "Neutral" },
  { value: "happy", label: "Happy" },
  { value: "sad", label: "Sad" },
  { value: "surprised", label: "Surprised" },
  { value: "angry", label: "Angry" },
];
const USE_CHIPS: { value: string; labelKey: keyof UiStrings }[] = [
  { value: "avatar", labelKey: "toolUseAvatar" },
  { value: "practice", labelKey: "toolUsePractice" },
  { value: "cover-art", labelKey: "toolUseCover" },
  { value: "side-character", labelKey: "toolUseSide" },
  { value: "placeholder", labelKey: "toolUsePlaceholder" },
  { value: "curious", labelKey: "toolUseCurious" },
];

/** The staged working moment (T3): what is happening, a bar that fills, ~2s total. */
const WORK_MS = 1900;
const STAGE_AT = [0, 380, 760, 1140, 1520];
const STAGE_PROGRESS = [8, 27, 49, 72, 96];

function SelectField({ id, label, value, options, onChange }: {
  id: string;
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="ss-field">
      <label className="ss-field-label" htmlFor={id}>{label}</label>
      <select
        id={id}
        data-tool-input={id.replace("face-", "")}
        className="ss-field-control"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </div>
  );
}

export default function FaceTool({
  strings: t,
  hdHref,
  variant,
}: {
  strings: UiStrings;
  hdHref: string;
  /** A preset of the same engine: "avatar" and "profile" start at a young-adult, friendly portrait (the profile preset is the realistic face for a profile slot); "baby" at the youngest face with a soft expression. */
  variant?: "avatar" | "baby" | "profile";
}) {
  const presetEmotion: Emotion = variant ? "happy" : "neutral";
  const [gender, setGender] = useState<Gender>("female");
  const [age, setAge] = useState<Age>("young");
  const [emotion, setEmotion] = useState<Emotion>(presetEmotion);
  const [seedText, setSeedText] = useState("");
  const [seedError, setSeedError] = useState<string | null>(null);
  const [state, setState] = useState<ToolState>("idle");
  const [stage, setStage] = useState(0);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<FaceResult | null>(null);
  const [offerMoment, setOfferMoment] = useState<"result" | "export">("result");
  // The result-moment offer card is a once-per-browser-session ask (inspection
  // chg_ux_cc84689cab13667a: two JP users hit the paywall after every
  // generation): it shows on the first result of the session only. The
  // export-moment card (the download press) is unchanged and always shows.
  const [offerCardShown, setOfferCardShown] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem("aiface_result_offer_seen") === "1";
    } catch {
      return false;
    }
  });
  // offerCardShown only remembers that this session has seen the ask; the
  // card's own visibility is this flag, so the card stays on screen while its
  // result is showing and goes away when the next generation starts.
  const [resultOfferVisible, setResultOfferVisible] = useState(false);
  const [sample, setSample] = useState<FaceResult | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [useTag, setUseTag] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  // The PRD's empty state: a real, pre-generated sample face, labelled honestly,
  // so a stranger sees what they will get before pressing anything. Parameters
  // stay where the visitor set them (P1) — the sample never hijacks them.
  useEffect(() => {
    try {
      setSample(renderFace({ gender: "female", age: "young", emotion: presetEmotion, seed: 42 }));
    } catch {
      // No canvas: the placeholder card stays and Generate reports the error honestly.
    }
    return clearTimers;
  }, [clearTimers, presetEmotion]);

  const run = useCallback((seed: number, params?: { gender: Gender; age: Age; emotion: Emotion }) => {
    clearTimers();
    setSeedError(null);
    setRenderError(null);
    setStage(0);
    setProgress(STAGE_PROGRESS[0]);
    setState("working");
    setResultOfferVisible(false);
    STAGE_AT.forEach((at, index) => {
      if (index === 0) return;
      timers.current.push(window.setTimeout(() => {
        setStage(index);
        setProgress(STAGE_PROGRESS[index]);
      }, at));
    });
    timers.current.push(window.setTimeout(() => {
      try {
        const face = renderFace({ gender: params?.gender ?? gender, age: params?.age ?? age, emotion: params?.emotion ?? emotion, seed });
        setResult(face);
        setOfferMoment("result");
        setProgress(100);
        setState("success");
      } catch {
        setRenderError(t.toolRenderError);
        setState("error");
      }
    }, WORK_MS));
  }, [clearTimers, gender, age, emotion, t.toolRenderError]);

  // Conversion experiment exp-example-chip-tool-start: one click on the
  // empty-state sample card reproduces exactly the sample being shown —
  // the sample's own settings and its seed 42 — as the visitor's result.
  // The Random button and the visitor's own parameter choices are untouched.
  const onTryExample = useCallback(() => {
    setGender("female");
    setAge("young");
    setEmotion(presetEmotion);
    setSeedText("42");
    run(42, { gender: "female", age: "young", emotion: presetEmotion });
  }, [run, presetEmotion]);

  const onGenerate = useCallback(() => {
    const text = seedText.trim();
    if (text === "") {
      // Empty seed field: each press draws from a fresh random seed.
      run(randomSeed());
      return;
    }
    const parsed = parseSeed(text);
    if (parsed === null) {
      setSeedError(t.toolSeedInvalid);
      return;
    }
    run(parsed);
  }, [run, seedText, t.toolSeedInvalid]);

  // P1: random is off by default; this press keeps the visitor's gender, age
  // and emotion and re-slaps a new plate number on the field, then draws.
  const onRandom = useCallback(() => {
    const seed = randomSeed();
    setSeedText(String(seed));
    run(seed);
  }, [run]);

  // chg_ux_cc84689cab13667a: the result plate is a dead click today; when a
  // real result is showing (never the labelled sample), pressing it downloads
  // that face exactly like the Download PNG link beside it.
  const downloadResult = useCallback(() => {
    if (!result) return;
    const anchor = document.createElement("a");
    anchor.href = result.dataUrl;
    anchor.download = fileNameFor(result.seed);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setOfferMoment("export");
    track("export", { format: "png" });
  }, [result]);

  // The result-moment offer card shows once per browser session: the moment it
  // renders on a result, remember it (sessionStorage, best-effort) so later
  // generations in the same session stay offer-free. The export-moment card
  // (the download press) always shows and is untouched.
  useEffect(() => {
    if (offerMoment === "result" && !offerCardShown && result && state !== "working" && state !== "error") {
      setResultOfferVisible(true);
      setOfferCardShown(true);
      try {
        window.sessionStorage.setItem("aiface_result_offer_seen", "1");
      } catch {
        // Storage unavailable (private mode): the flag holds for this session only.
      }
    }
  }, [offerMoment, offerCardShown, result, state]);

  const shown = result ?? sample;
  const isSample = !result && shown !== null;
  const stageLabels = [t.toolStagePrepare, t.toolStageNoise, t.toolStageShape, t.toolStageSkin, t.toolStageFinish];
  const optionLabel = (options: Option[], value: string) => options.find((o) => o.value === value)?.label ?? value;
  const cardAria = shown
    ? isSample
      ? `${t.toolResultCardSampleAria}. ${optionLabel(GENDERS, shown.params.gender)}, ${optionLabel(AGES, shown.params.age)}, ${optionLabel(EMOTIONS, shown.params.emotion)}. ${t.toolSeedLabel} ${shown.seed}.`
      : `${t.toolResultCardAria}. ${optionLabel(GENDERS, shown.params.gender)}, ${optionLabel(AGES, shown.params.age)}, ${optionLabel(EMOTIONS, shown.params.emotion)}. ${t.toolSeedLabel} ${shown.seed}.`
    : t.toolResultCardEmptyAria;
  const resultJson = result
    ? JSON.stringify({ image: fileNameFor(result.seed), seed: result.seed, width: result.width, height: result.height })
    : undefined;

  return (
    <section
      className="ss-tool"
      data-capability="face-generator"
      data-operation="tool-spec"
      data-state={state}
      data-use={useTag ?? undefined}
      aria-busy={state === "working" ? true : undefined}
    >
      <div className="ss-tool-body">
        <div className="ss-tool-part">
          <div className="ss-fields">
            <SelectField id="face-gender" label={t.toolGenderLabel} value={gender} options={GENDERS} onChange={(v) => setGender(v as Gender)} />
            <SelectField id="face-age" label={t.toolAgeLabel} value={age} options={AGES} onChange={(v) => setAge(v as Age)} />
            <SelectField id="face-emotion" label={t.toolEmotionLabel} value={emotion} options={EMOTIONS} onChange={(v) => setEmotion(v as Emotion)} />
          </div>
          <div className="ss-actions">
            <div className="ss-seed-field">
              <label className="ss-field-label" htmlFor="face-seed">{t.toolSeedLabel}</label>
              <input
                id="face-seed"
                data-tool-input="seed"
                className="ss-field-control ss-seed-input"
                type="number"
                inputMode="numeric"
                min={1}
                max={999999}
                step={1}
                value={seedText}
                onChange={(event) => {
                  setSeedText(event.target.value);
                  if (seedError) setSeedError(null);
                }}
                aria-invalid={seedError ? true : undefined}
                aria-describedby={seedError ? "face-seed-error" : "face-seed-hint"}
              />
            </div>
            {/* A press during the staged working window must never be a dead
                click: run() already clearTimers() and resets stage/progress,
                and the engine is deterministic, so the press restarts the run. */}
            <button type="button" className="ss-primary" data-tool-primary data-jtbd-action onClick={onGenerate}>
              {state === "success" ? t.toolGenerateAgain : t.toolGenerate}
            </button>
            <button type="button" className="ss-secondary" onClick={onRandom}>
              {t.toolRandomSeed}
            </button>
          </div>
          <p id="face-seed-hint" className="ss-hint">{t.toolSeedHint}</p>
          {seedError ? (
            <p id="face-seed-error" className="ss-error" role="alert">{seedError}</p>
          ) : null}
        </div>
      </div>
      <div
        className="ss-tool-part ss-result"
        aria-live="polite"
      >
        {state === "working" ? (
          <div className="ss-progress" role="status">
            <p className="ss-progress-label">{stageLabels[Math.min(stage, stageLabels.length - 1)]}</p>
            <div
              className="ss-progress-track"
              role="progressbar"
              aria-label={t.toolProgressLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div className="ss-progress-bar" style={{ width: `${progress}%` }} />
            </div>
            <div className="ss-use-row">
              <p className="ss-use-question">{t.toolUseQuestion}</p>
              <div className="ss-use-chips" role="group" aria-label={t.toolUseQuestion}>
                {USE_CHIPS.map((chip) => (
                  <button
                    key={chip.value}
                    type="button"
                    className="ss-use-chip"
                    aria-pressed={useTag === chip.value}
                    onClick={() => setUseTag(useTag === chip.value ? null : chip.value)}
                  >
                    {t[chip.labelKey]}
                  </button>
                ))}
              </div>
              <span className="ss-use-skip">{t.toolUseSkippable}</span>
            </div>
          </div>
        ) : null}
        {state === "error" ? (
          <div className="ss-result-error" role="alert">
            <p>{renderError ?? t.toolRenderError}</p>
            <button type="button" className="ss-secondary" onClick={onGenerate}>{t.toolTryAgain}</button>
          </div>
        ) : null}
        {state !== "working" && state !== "error" ? (
          <>
            {state === "idle" && !sample ? (
              <p className="ss-result-note">{t.toolResultNote}</p>
            ) : null}
            <div
              className="ss-result-card plate-card"
              role="img"
              aria-label={result ? `${cardAria} ${t.toolDownloadAria}.` : cardAria}
              title={result ? `${t.toolDownloadAria}.` : undefined}
              onClick={result ? downloadResult : undefined}
              style={result ? { cursor: "pointer" } : undefined}
              data-empty={shown ? undefined : ""}
              data-filled={shown ? "" : undefined}
            >
              {shown ? (
                <img className="ss-result-face" src={shown.dataUrl} width={256} height={256} alt="" />
              ) : (
                <img
                  className="ss-result-face ss-result-arrival"
                  src="/images/faces-plate-motif.png"
                  width={256}
                  height={256}
                  alt=""
                  aria-hidden="true"
                />
              )}
            </div>
            {shown ? (
              <p className="ss-result-plate plate-caption">
                <span className="dot" aria-hidden="true" />
                {isSample
                  ? formatMessage(t.toolSamplePlate, { seed: shown.seed })
                  : formatMessage(t.toolPlate, { seed: shown.seed })}
              </p>
            ) : null}
            {/* Conversion experiment exp-example-chip-tool-start: the one-click
                example chip sits with the sample it reproduces, only while the
                sample is showing (idle, no result yet) — never over the visitor's
                own result, and hidden while working like the rest of the sample. */}
            {isSample && state === "idle" ? (
              <button
                type="button"
                className="ss-secondary"
                data-shipsite-cta="example-chip"
                data-shipsite-moment="tool_start"
                onClick={onTryExample}
              >
                {t.toolTryExample}
              </button>
            ) : null}
            {result ? (
              <div className="ss-result-links">
                {/* The kit's a[download] watcher reports "export" only after a
                    deferred window, which a visitor who leaves right after the
                    click loses; report it the moment the press happens. */}
                <a className="ss-secondary" href={result.dataUrl} download={fileNameFor(result.seed)} aria-label={t.toolDownloadAria} onClick={() => {
                  setOfferMoment("export");
                  track("export", { format: "png" });
                }}>
                  {t.toolDownload}
                </a>
              </div>
            ) : null}
            {result ? (
              <p className="ss-hd-line">
                {t.toolHdLineText}{" "}
                <a href={hdHref}>{t.toolHdLink}</a>
              </p>
            ) : null}
            {/* The result data (and its expandable detail) belongs with the
                result, directly after its download control: on a phone the
                tool then reads inputs → start → result → controls → download
                → data, with nothing long between. */}
            {result ? (
              <>
                <p className="ss-result-data-line" data-tool-output>{resultJson}</p>
                <details className="ss-result-data">
                  <summary>{t.toolDataSummary}</summary>
                  <pre>{JSON.stringify({ image: fileNameFor(result.seed), seed: result.seed, width: result.width, height: result.height }, null, 2)}</pre>
                </details>
              </>
            ) : null}
          </>
        ) : null}
      </div>
      {/* P4: the intro offer sits in the tool's own foot column (the empty
          half of the left column after a run), so the loop — inputs, start,
          result, its controls, download/share — stays inside one 1440x900
          screen; the result data lives in the result part above, so on a
          phone the order reads start → result → controls → download → data,
          with only the offer card after it. */}
      {result &&
      state !== "working" &&
      state !== "error" &&
      (offerMoment === "export" || (offerMoment === "result" && resultOfferVisible)) ? (
        <div className="ss-tool-foot">
          <OfferCard
            key={offerMoment}
            moment={offerMoment}
            compact={offerMoment === "export"}
            offer={{
              id: "pro-intro",
              tierId: "pro",
              button: t.paywallExportButton,
              terms: t.paywallExportTerms,
              href: "/api/pay/checkout?plan=pro",
            }}
            title={t.paywallExportTitle}
            bullets={[t.paywallExportBulletHd, t.paywallExportBulletLicense, t.paywallExportBulletPriority]}
            workaround={t.paywallExportWorkaround}
          />
        </div>
      ) : null}
    </section>
  );
}
