"use client";

// The examples gallery for /ai-profile-picture-generator/: the approved copy's
// three items, each framed as it would sit in a profile slot. The faces are the
// product's own result — drawn live by the same on-device engine, one per card,
// cropped to the circle a profile site shows — not stock photographs and not
// static assets. Equal-width cards, like every gallery on the site.
import { useEffect, useState } from "react";
import { renderFace, type FaceParams, type FaceResult } from "@/lib/face-engine";
import { renderInline } from "@/lib/rich-text";
import { Cards } from "../Layout";

type ItemLike = { title?: string; body?: string };

const YOUNG_SMILING: FaceParams = { gender: "female", age: "young", emotion: "happy", seed: 771203 };
const OLDER_NEUTRAL: FaceParams = { gender: "male", age: "old", emotion: "neutral", seed: 390115 };

function faceAlt(result: FaceResult): string {
  const p = result.params;
  return `A generated portrait: a ${p.age} ${p.gender} with a ${p.emotion} expression, drawn from seed ${p.seed}.`;
}

export default function ProfileExamples({ items }: { items: ItemLike[] }) {
  const [faces, setFaces] = useState<FaceResult[]>([]);

  useEffect(() => {
    // The first two faces match their cards' parameters; the third is whatever
    // the generator draws next — the "Random draw" card, exactly as labelled.
    const genders = ["female", "male"] as const;
    const ages = ["young", "middle", "old"] as const;
    const emotions = ["neutral", "happy", "surprised", "sad"] as const;
    const random: FaceParams = {
      gender: genders[Math.floor(Math.random() * genders.length)],
      age: ages[Math.floor(Math.random() * ages.length)],
      emotion: emotions[Math.floor(Math.random() * emotions.length)],
      seed: Math.floor(Math.random() * 900000) + 1000,
    };
    setFaces([renderFace(YOUNG_SMILING), renderFace(OLDER_NEUTRAL), renderFace(random)]);
  }, []);

  return (
    <Cards>
      {items.map((item, index) => (
        <article className="ss-card" key={item.title ?? index}>
          {faces[index] ? (
            <img
              className="ss-demo-face ss-example-face"
              src={faces[index].dataUrl}
              width={128}
              height={128}
              alt={faceAlt(faces[index])}
              style={{ borderRadius: "50%" }}
            />
          ) : null}
          <h3 className="ss-card-title">{item.title}</h3>
          <p className="ss-card-body">{renderInline(item.body ?? "", `example-${index}`)}</p>
        </article>
      ))}
    </Cards>
  );
}
