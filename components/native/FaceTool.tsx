"use client";

// The face generator's free lane, as the approved comp draws it: preset chips,
// gender and emotion selects, an age slider with its visible value, one
// Generate button, a wait line with a progress element while state is working,
// and the seed folded into a closed "More options" details. The drawing runs
// entirely in the visitor's browser (lib/face-engine.ts) — no upload, no
// account, and the 256×256 PNG downloads at its native size.

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { UiStrings } from "@/lib/ui-strings";
import {
  FACE_AGE_MAX,
  FACE_AGE_MIN,
  fileNameFor,
  randomSeed,
  renderFace,
  SEED_MAX,
  SEED_MIN,
  type Emotion,
  type FaceCrop,
  type FaceParams,
  type FaceResult,
  type Gender,
} from "@/lib/face-engine";

type ToolState = "idle" | "working" | "success" | "error";
type PresetId = "default" | "baby" | "profile" | "avatar";

const PRESETS: readonly PresetId[] = ["default", "baby", "profile", "avatar"];
const EMOTIONS: readonly Emotion[] = ["neutral", "happy", "sad", "angry", "surprised"];

/** "42" → 42; anything else (including blanks) is not a valid seed. */
function parseSeedValue(text: string): number | null {
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return Number.isInteger(value) && value >= SEED_MIN && value <= SEED_MAX ? value : null;
}

export type FaceToolProps = {
  ui: UiStrings;
  /** The resolved locale code, for anything the tool formats itself. */
  language?: string;
  /** The avatar page opens the tool on its Avatar preset (circle crop). */
  variant?: "standard" | "avatar";
  /** The paid written-prompt lane (prompt-face), rendered inside a closed details. */
  promptLane?: ReactNode;
};

export function FaceTool({ ui, variant = "standard", promptLane }: FaceToolProps) {
  const [gender, setGender] = useState<Gender>("female");
  const [age, setAge] = useState(30);
  const [emotion, setEmotion] = useState<Emotion>("happy");
  const [seedText, setSeedText] = useState("42");
  const [crop, setCrop] = useState<FaceCrop>(variant === "avatar" ? "circle" : "square");
  const [preset, setPreset] = useState<PresetId | null>(null);
  const [state, setState] = useState<ToolState>("idle");
  const [result, setResult] = useState<FaceResult | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [saved, setSaved] = useState(false);
  const stageTimers = useRef<number[]>([]);

  useEffect(() => () => stageTimers.current.forEach((id) => window.clearTimeout(id)), []);

  const stageLabels = [ui.toolStagePrepare, ui.toolStageNoise, ui.toolStageShape, ui.toolStageSkin, ui.toolStageFinish];
  const pct = Math.round(((stageIndex + 1) / (stageLabels.length + 1)) * 100);

  const clearStages = () => {
    stageTimers.current.forEach((id) => window.clearTimeout(id));
    stageTimers.current = [];
  };

  const applyPreset = (id: PresetId) => {
    setPreset(id);
    if (id === "default") {
      setGender("female");
      setAge(30);
      setEmotion("happy");
      setCrop("square");
    } else if (id === "baby") {
      setAge(8);
      setCrop("square");
    } else if (id === "profile") {
      setCrop("profile");
    } else {
      setCrop("circle");
    }
  };

  const randomize = () => {
    setSeedText(String(randomSeed()));
  };

  /** The marked example: one control that fills every input, then renders it. */
  const runExample = () => {
    setGender("female");
    setAge(24);
    setEmotion("happy");
    setSeedText("424242");
    setPreset("profile");
    setCrop("profile");
    generate({ gender: "female", age: 24, emotion: "happy", seed: 424242, crop: "profile" });
  };

  const generate = useCallback((override?: FaceParams) => {
    if (state === "working") return;
    const trimmed = seedText.trim();
    let seed: number;
    if (trimmed === "") {
      seed = randomSeed();
    } else {
      const parsed = parseSeedValue(trimmed);
      if (parsed === null) {
        setState("error");
        setErrorText(ui.toolSeedInvalid);
        setResult(null);
        return;
      }
      seed = parsed;
    }
    clearStages();
    setState("working");
    setErrorText(null);
    setSaved(false);
    setResult(null);
    setStageIndex(0);
    const params: FaceParams = override ?? { gender, age, emotion, seed, crop };
    stageLabels.forEach((_, index) => {
      stageTimers.current.push(
        window.setTimeout(() => setStageIndex(index + 1), 260 * (index + 1)),
      );
    });
    stageTimers.current.push(
      window.setTimeout(() => {
        try {
          const face = renderFace(params);
          setResult(face);
          setState("success");
        } catch {
          setState("error");
          setErrorText(ui.toolRenderError);
        }
      }, 260 * (stageLabels.length + 1)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, seedText, gender, age, emotion, crop, ui.toolSeedInvalid, ui.toolRenderError]);

  const presetLabel = (id: PresetId): string => {
    if (id === "default") return ui.toolPresetDefault;
    if (id === "baby") return ui.toolPresetBaby;
    if (id === "profile") return ui.toolPresetProfile;
    return ui.toolPresetAvatar;
  };
  const emotionLabel = (id: Emotion): string => {
    if (id === "neutral") return ui.toolEmotionNeutral;
    if (id === "happy") return ui.toolEmotionHappy;
    if (id === "sad") return ui.toolEmotionSad;
    if (id === "angry") return ui.toolEmotionAngry;
    return ui.toolEmotionSurprised;
  };

  return (
    <section className="ss-tool ss-instrument" data-instrument data-operation="" data-state={state}>
      <section className="ss-tool ss-spec" data-capability="face-generator" data-operation="tool-spec" data-state={state}>
        <div className="ss-chip-row" role="group" aria-label={ui.toolPresetLabel}>
          {PRESETS.map((id) => (
            <button
              key={id}
              type="button"
              className="ss-chip"
              aria-pressed={preset === id}
              onClick={() => applyPreset(id)}
            >
              {presetLabel(id)}
            </button>
          ))}
        </div>

        <div className="ss-fields">
          <label className="ss-field">
            <span className="ss-field-label">{ui.toolGenderLabel}</span>
            <select
              data-tool-input="gender"
              value={gender === "female" ? "Female" : "Male"}
              onChange={(event) => setGender(event.currentTarget.value === "Male" ? "male" : "female")}
            >
              <option value="Female">{ui.toolGenderFemale}</option>
              <option value="Male">{ui.toolGenderMale}</option>
            </select>
          </label>
          <label className="ss-field">
            <span className="ss-field-label">{ui.toolEmotionLabel}</span>
            <select
              data-tool-input="emotion"
              value={emotion}
              onChange={(event) => setEmotion(event.currentTarget.value as Emotion)}
            >
              {EMOTIONS.map((id) => (
                <option key={id} value={id}>{emotionLabel(id)}</option>
              ))}
            </select>
          </label>
          <label className="ss-field ss-field-age">
            <span className="ss-field-label">
              {ui.toolAgeLabel}: <output>{age}</output>
            </span>
            <input
              data-tool-input="age"
              type="range"
              min={FACE_AGE_MIN}
              max={FACE_AGE_MAX}
              step={1}
              value={age}
              onChange={(event) => setAge(Number(event.currentTarget.value))}
            />
          </label>
        </div>

        <button
          type="button"
          className="ss-primary ss-generate"
          data-jtbd-action
          aria-busy={state === "working"}
          onClick={() => generate()}
        >
          {state === "success" ? ui.toolGenerateAgain : ui.toolGenerate}
        </button>

        <div className="ss-example-row">
          <button type="button" className="ss-secondary ss-example" data-shipsite-example onClick={runExample}>
            {ui.toolExampleLabel}
          </button>
          <span className="ss-hint" data-shipsite-example-credit>{ui.toolExampleCredit}</span>
        </div>

        {state === "working" ? (
          <div className="ss-wait" role="status">
            <span className="ss-wait-title">{ui.toolWorkingLabel}</span>
            <span className="ss-wait-stage">{stageLabels[stageIndex]}</span>
            <progress max={100} value={pct} aria-label={ui.toolProgressLabel} />
          </div>
        ) : null}

        {state === "error" ? (
          <p className="ss-tool-error" role="alert" data-error={errorText === ui.toolSeedInvalid ? "seed" : "render"}>
            {errorText ?? ui.toolRenderError}
          </p>
        ) : null}

        {state === "success" && result ? (
          <div className="ss-result" role="status">
            <figure className="ss-result-card">
              <img src={result.dataUrl} width={256} height={256} alt={ui.toolResultCardAria} />
              <figcaption className="ss-plate">
                {ui.toolPlate.replace("{seed}", String(result.seed))}
              </figcaption>
            </figure>
            <div className="ss-result-actions">
              <a
                className="ss-secondary ss-download"
                href={result.dataUrl}
                download={fileNameFor(result.params.seed)}
                aria-label={ui.toolDownloadAria}
                onClick={() => setSaved(true)}
              >
                {ui.toolDownload}
              </a>
              <p className="ss-hd-line">
                {ui.toolHdLineText} <a href="/pricing/">{ui.toolHdLink}</a>
              </p>
              {saved ? <p className="ss-saved">{ui.toolSavedNote}</p> : null}
            </div>
            <details className="ss-tool-data">
              <summary>{ui.toolDataSummary}</summary>
              <pre data-tool-output>
                {JSON.stringify({ image: result.dataUrl, seed: result.seed, width: result.width, height: result.height })}
              </pre>
            </details>
          </div>
        ) : null}

        <details className="ss-more">
          <summary>{ui.toolMoreOptions}</summary>
          <div className="ss-more-body">
            <label className="ss-field ss-field-seed">
              <span className="ss-field-label">{ui.toolSeedLabel}</span>
              <input
                data-tool-input="seed"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={seedText}
                onChange={(event) => setSeedText(event.currentTarget.value)}
              />
            </label>
            <p className="ss-hint">{ui.toolSeedHint}</p>
            <button type="button" className="ss-secondary" onClick={randomize}>
              {ui.toolRandomSeed}
            </button>
          </div>
        </details>

        {promptLane ? (
          <details className="ss-prompt-lane">
            <summary>{ui.promptLaneSummary}</summary>
            {promptLane}
          </details>
        ) : null}
      </section>
    </section>
  );
}
