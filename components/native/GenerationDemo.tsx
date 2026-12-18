"use client";

// The sections' demonstration figure: the real on-device engine
// (lib/face-engine.ts) draws the example faces right where the section sits —
// the product's own result, not a static asset and not a stock photograph.
// "avatar" shows one generation as request → result; "random" shows a random
// press and the same seed pressed again, coming back identical.
import { useEffect, useState } from "react";
import { renderFace, type FaceParams, type FaceResult } from "@/lib/face-engine";

type Panel = {
  label: string;
  result: FaceResult | null;
  chips?: string[];
};

const AVATAR_REQUEST: FaceParams = { gender: "female", age: "young", emotion: "happy", seed: 128731 };
const RANDOM_PRESS: FaceParams = { gender: "male", age: "middle", emotion: "neutral", seed: 483920 };

function faceAlt(result: FaceResult): string {
  const p = result.params;
  return `A generated portrait: a ${p.age} ${p.gender} with a ${p.emotion} expression, drawn from seed ${p.seed}.`;
}

export default function GenerationDemo({ mode }: { mode: "avatar" | "random" }) {
  const [panels, setPanels] = useState<Panel[]>([]);

  useEffect(() => {
    if (mode === "avatar") {
      const result = renderFace(AVATAR_REQUEST);
      setPanels([
        {
          label: "The request",
          result: null,
          chips: ["Female", "Young adult", "Happy", "Seed 128731"],
        },
        { label: "The result", result },
      ]);
    } else {
      const first = renderFace(RANDOM_PRESS);
      const again = renderFace(RANDOM_PRESS);
      setPanels([
        { label: "First press — random seed 483920", result: first },
        { label: "Second press — the same seed", result: again },
      ]);
    }
  }, [mode]);

  const caption =
    mode === "avatar"
      ? "One generation, request and result: the engine drew this portrait on this page, in your browser — a 256×256 PNG, kept local."
      : "The same seed twice, side by side: press Random again on any face you like and the engine returns exactly that stranger.";

  return (
    <figure className="ss-figure ss-demo" data-demo-mode={mode}>
      <div className="ss-demo-row">
        {panels.map((panel) => (
          <div className="ss-demo-panel" key={panel.label}>
            <span className="ss-demo-label">{panel.label}</span>
            {panel.result ? (
              <img
                className="ss-demo-face"
                src={panel.result.dataUrl}
                width={128}
                height={128}
                alt={faceAlt(panel.result)}
              />
            ) : (
              <div className="ss-figure-grid">
                {panel.chips?.map((chip) => (
                  <span className="ss-figure-chip" key={chip}>{chip}</span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
