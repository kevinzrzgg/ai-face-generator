# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-15 · face-generator/basic acceptance sample is self-contradictory: it demands equals "256x256" AND json-has-fields on the same trimmed [data-tool-output] string; QA probe parses JSON only from that trimmed text (not the regio (from run_52d2959b-c7c)

## Lessons
- 2026-12-14 · render_draft 的 html 参数会被存成占位引用文本，read_draft 读不出源码，SEARCH/REPLACE 会失配；重画首页必须在新一轮直接传完整 html + fresh:true，不要试图从占位引用做编辑。 — why: turn 1 传的 html 被存为占位引用，read_draft 只返回引用文本，三次 SEARCH/REPLACE 全部失配浪费渲染轮次。 (from run_fdf36946-f2e-design)
