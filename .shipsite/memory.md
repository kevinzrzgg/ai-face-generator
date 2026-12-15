# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2026-12-15 · 不要再向 owner 要 Resend 密钥（RESEND_API_KEY）：邮件发信已改回方案内批准的 api.waffo.ai，用声明的 Waffo 平台密钥 PAYMENT_PRIVATE_KEY 发信，Resend 分支已废弃。 — why: pmq_95c638b1 的 RESEND_API_KEY 声明已被修复替换（email.mjs 曾连 api.resend.com，超出方案外契约，run_4f5d775a-235 已改接 Waffo）；site_secret_readiness 中也无 RESEND_API_KEY，且 Waffo 平台已持有 PAYMENT_PRIVATE_KEY。 (from dijiang:turn_e7a7c4f1774e479f90b3)
- 2026-12-15 · backend/email.mjs 发信必须走 api.waffo.ai（WAFFO_EMAIL_API_KEY），绝不能调 api.resend.com 或合同外主机；密钥未绑定时返回 503 api_key_missing 且不发起任何外网请求。 — why: 修复轮要求：早前修复把 api.resend.com 接进 backend/email.mjs 被后端合同拒绝（后端合同只声明 api.replicate.com/Waffo）；2026-12-15 改为 Waffo 发信并通过 check_backend 空水位验证。 (from run_f40bd0a0-d6f)

## Product decisions
_(none yet)_

## Open issues
- 2026-12-15 · 发信服务接入被计划合同卡住：backend/email.mjs 访问 api.resend.com，但已批准的后端合同只声明 api.replicate.com。patch_strategy 无法修改 backend 字段，relaunch_stage prd 返回 service_declaration_pending（合同声明服务后会自动续跑一次）。RESEND_API_KEY 尚未成为站点声明密钥，暂不要 request_secr — why: 避免后续运行重复 relaunch_stage/patch_strategy 撞同样的拒绝；Resend 接入的唯一解锁条件是合同声明该服务，之后自动续跑并发密钥卡。 (from dijiang:turn_efa43a06a3074489b95b)
- 2026-12-15 · face-generator/basic acceptance sample is self-contradictory: it demands equals "256x256" AND json-has-fields on the same trimmed [data-tool-output] string; QA probe parses JSON only from that trimmed text (not the regio (from run_52d2959b-c7c)

## Lessons
- 2026-12-14 · render_draft 的 html 参数会被存成占位引用文本，read_draft 读不出源码，SEARCH/REPLACE 会失配；重画首页必须在新一轮直接传完整 html + fresh:true，不要试图从占位引用做编辑。 — why: turn 1 传的 html 被存为占位引用，read_draft 只返回引用文本，三次 SEARCH/REPLACE 全部失配浪费渲染轮次。 (from run_fdf36946-f2e-design)
