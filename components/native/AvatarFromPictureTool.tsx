"use client";

// The create-avatar-from-picture tool: a local canvas cropper. The visitor's
// picture is read with FileReader and drawn onto <canvas>; nothing is uploaded
// and nothing is restyled — export runs through canvas.toBlob in the page.
// DOM contract: data-capability on the root, data-state for the events kit,
// data-tool-output on the result part, data-demo-sample on the synthetic
// sample control so the tool can be exercised without a real file.
import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/shipsite-events";

const PREVIEW = 320;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const SIZES: { value: number; label: string }[] = [
  { value: 256, label: "256 × 256" },
  { value: 512, label: "512 × 512" },
  { value: 1024, label: "1024 × 1024" },
];

type Shape = "square" | "circle";

type Offset = { x: number; y: number };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Cover-crop the picture into the square canvas, honouring zoom, pan and the
 *  circle mask. Offsets are fractions of the canvas side, clamped to the
 *  overflow so the frame never shows empty corners. */
function drawOnto(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  zoom: number,
  offset: Offset,
  shape: Shape,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const side = canvas.width;
  ctx.clearRect(0, 0, side, side);
  const cover = Math.max(side / img.naturalWidth, side / img.naturalHeight);
  const scale = cover * zoom;
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  const slackX = Math.max(0, (w - side) / 2);
  const slackY = Math.max(0, (h - side) / 2);
  const x = (side - w) / 2 + clamp(offset.x * side, -slackX, slackX);
  const y = (side - h) / 2 + clamp(offset.y * side, -slackY, slackY);
  const clipped = shape === "circle";
  if (clipped) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(side / 2, side / 2, side / 2, 0, Math.PI * 2);
    ctx.clip();
  }
  ctx.drawImage(img, x, y, w, h);
  if (clipped) ctx.restore();
}

/** A synthetic portrait drawn in code, for the "try a sample" control: the
 *  same crop path a real picture takes, without asking for a file. */
function samplePortrait(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const bg = ctx.createLinearGradient(0, 0, 640, 640);
  bg.addColorStop(0, "#2a3f3c");
  bg.addColorStop(1, "#17211f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 640);
  ctx.fillStyle = "#0e1514";
  ctx.beginPath();
  ctx.ellipse(320, 660, 250, 190, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d8a878";
  ctx.beginPath();
  ctx.ellipse(320, 330, 128, 158, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3d2b1f";
  ctx.beginPath();
  ctx.ellipse(320, 250, 138, 92, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#26343b";
  ctx.beginPath();
  ctx.ellipse(274, 316, 14, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(366, 316, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a5a44";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(320, 388, 34, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
  return canvas.toDataURL("image/png");
}

export default function AvatarFromPictureTool() {
  const [state, setState] = useState<"idle" | "ready">("idle");
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [shape, setShape] = useState<Shape>("square");
  const [size, setSize] = useState(256);
  const [error, setError] = useState<string | null>(null);
  const [savedAs, setSavedAs] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ px: number; py: number; base: Offset } | null>(null);

  // Redraw the preview whenever the framing changes or a picture arrives.
  useEffect(() => {
    const canvas = previewRef.current;
    const img = imgRef.current;
    if (!canvas || !img || state !== "ready") return;
    drawOnto(canvas, img, zoom, offset, shape);
  }, [zoom, offset, shape, state]);

  const loadImage = useCallback((src: string) => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setSavedAs(null);
      setError(null);
      setState("ready");
    };
    img.onerror = () => {
      setError("That file could not be read as an image — try a JPG, PNG or WebP.");
    };
    img.src = src;
  }, []);

  const onFile = useCallback(
    (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        setError("Choose a JPG, PNG or WebP image.");
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setError("Keep the picture under 10 MB — the crop runs on your device, so big files only slow it down.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => loadImage(String(reader.result));
      reader.onerror = () => setError("Your browser could not read that file — try again or pick another picture.");
      reader.readAsDataURL(file);
    },
    [loadImage],
  );

  const onSample = useCallback(() => {
    loadImage(samplePortrait());
  }, [loadImage]);

  const onExport = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    const out = document.createElement("canvas");
    out.width = size;
    out.height = size;
    drawOnto(out, img, zoom, offset, shape);
    out.toBlob((blob) => {
      if (!blob) {
        setError("The export was blocked — try again or reload the page.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `avatar-${size}.png`;
      link.click();
      URL.revokeObjectURL(url);
      setSavedAs(`avatar-${size}.png`);
      setError(null);
      track("export", { capability: "avatar-from-picture", size, shape, format: "png" });
    }, "image/png");
  }, [size, zoom, offset, shape]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (state !== "ready") return;
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = { px: event.clientX, py: event.clientY, base: offset };
    },
    [offset, state],
  );

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const side = event.currentTarget.getBoundingClientRect().width || PREVIEW;
    setOffset({
      x: drag.base.x + (event.clientX - drag.px) / side,
      y: drag.base.y + (event.clientY - drag.py) / side,
    });
  }, []);

  const onPointerEnd = useCallback(() => {
    dragRef.current = null;
  }, []);

  return (
    <section className="ss-tool" data-capability="avatar-from-picture" data-state={state}>
      <div className="ss-tool-body">
        <div className="ss-tool-part">
          <div className="ss-fields">
            <div className="ss-field">
              <label className="ss-field-label" htmlFor="avfp-shape">Shape</label>
              <select
                id="avfp-shape"
                data-tool-input="shape"
                className="ss-field-control"
                value={shape}
                onChange={(event) => setShape(event.target.value === "circle" ? "circle" : "square")}
              >
                <option value="square">Square</option>
                <option value="circle">Circle (round PNG)</option>
              </select>
            </div>
            <div className="ss-field">
              <label className="ss-field-label" htmlFor="avfp-size">Size</label>
              <select
                id="avfp-size"
                data-tool-input="size"
                className="ss-field-control"
                value={size}
                onChange={(event) => setSize(Number(event.target.value))}
              >
                {SIZES.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="ss-field">
            <label className="ss-field-label" htmlFor="avfp-zoom">Zoom</label>
            <input
              id="avfp-zoom"
              data-tool-input="zoom"
              className="ss-field-control"
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              disabled={state !== "ready"}
            />
          </div>
          <div className="ss-actions">
            <label className="ss-primary" data-tool-primary>
              Choose a picture
              <input
                type="file"
                accept="image/*"
                onChange={(event) => {
                  onFile(event.target.files);
                  event.target.value = "";
                }}
                style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}
              />
            </label>
            <button type="button" className="ss-secondary" data-demo-sample onClick={onSample}>
              Try a sample picture
            </button>
          </div>
          {error ? <p className="ss-error" role="alert">{error}</p> : null}
        </div>
        <div className="ss-tool-part ss-result" data-tool-output>
          {state === "ready" ? (
            <>
              <canvas
                ref={previewRef}
                width={PREVIEW}
                height={PREVIEW}
                aria-label="Avatar preview"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                style={{ touchAction: "none", maxWidth: "100%" }}
              />
              <p className="ss-hint">Drag the picture to reframe it; Zoom scales it inside the frame.</p>
              <div className="ss-actions">
                <button type="button" className="ss-primary" onClick={onExport}>Download PNG</button>
              </div>
              {savedAs ? <p className="ss-hint" role="status">Saved {savedAs} to your downloads.</p> : null}
            </>
          ) : (
            <p className="ss-hint">Your framed avatar appears here. The picture is cropped on your device — nothing is uploaded.</p>
          )}
        </div>
      </div>
    </section>
  );
}
