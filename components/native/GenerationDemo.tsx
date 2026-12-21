"use client";

// The sections' demonstration figure: the real on-device engine
// (lib/face-engine.ts) draws the example faces right where the section sits —
// the product's own result, not a static asset and not a stock photograph.
// "avatar" shows one generation three ways — the full square result, the same
// square with the profile-picture circle marked (cropped parts shaded), and
// the circular avatar a profile ends up with; "random" shows a random press
// and the same seed pressed again, coming back identical.
import { useEffect, useState } from "react";
import { renderFace, type FaceParams, type FaceResult } from "@/lib/face-engine";

type Panel = {
  label: string;
  result: FaceResult | null;
  chips?: string[];
  variant?: "square" | "crop-overlay" | "circle";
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
        { label: "The square result", result, variant: "square" },
        {
          label: "What the circle keeps (cropped parts shaded)",
          result,
          variant: "crop-overlay",
        },
        { label: "In a profile circle", result, variant: "circle" },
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
      ? "Profile sites crop square portraits into circles. Drawn live by the engine on this page, one 256×256 PNG kept local: the square result, exactly which parts of the face survive that crop (the shaded corners are what a profile discards), and the finished avatar — so you can judge it before downloading."
      : "The same seed twice, side by side: press Random again on any face you like and the engine returns exactly that stranger.";

  return (
    <figure className="ss-figure ss-demo" data-demo-mode={mode}>
      <div className="ss-demo-row">
        {panels.map((panel) => (
          <div className="ss-demo-panel" key={panel.label}>
            <span className="ss-demo-label">{panel.label}</span>
            {panel.result ? (
              panel.variant === "crop-overlay" ? (
                // The same square, with the profile-picture circle marked:
                // a dashed circle on the image, and a semi-transparent dark
                // shade (the ring outside the circle) over what a profile
                // crop discards.
                <span
                  style={{
                    position: "relative",
                    display: "inline-block",
                    inlineSize: 128,
                    blockSize: 128,
                    overflow: "hidden",
                  }}
                >
                  <img
                    className="ss-demo-face"
                    src={panel.result.dataUrl}
                    width={128}
                    height={128}
                    alt={faceAlt(panel.result)}
                    style={{ borderRadius: 0 }}
                  />
                  <span
                    aria-hidden
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: "50%",
                      boxShadow: "0 0 0 160px rgba(10, 8, 6, 0.5)",
                    }}
                  />
                  <span
                    aria-hidden
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: "50%",
                      border: "2px dashed rgba(255, 255, 255, 0.85)",
                    }}
                  />
                </span>
              ) : (
                <img
                  className="ss-demo-face"
                  src={panel.result.dataUrl}
                  width={128}
                  height={128}
                  alt={faceAlt(panel.result)}
                  style={panel.variant === "square" || panel.variant === "circle"
                    ? { borderRadius: panel.variant === "circle" ? "50%" : 0 }
                    : undefined}
                />
              )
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
