# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2026-12-15 · 发信最终方案（2026-12-15 最新）：邮件走 Resend（api.resend.com），密钥名 RESEND_API_KEY，须先在后端合同里声明再用 request_secret 请站长填写；api.waffo.ai 仅限结账/portal，绝不能发邮件。早前「email.mjs 保持离线、不要再要密钥」的记录已被这轮修复取代。 — why: 站内记忆自相矛盾（一条说保持离线，一条说走 Waffo），以对话最新决定为准：Waffo 不能发信，改用 Resend。 (from dijiang:turn_0648b24b5f81473a8e36)
- 2026-12-15 · backend/email.mjs 发信保持离线：无任何 fetch，不调 api.waffo.ai（Waffo 在本站合同里仅限结账/portal，绝不发邮件）、不调 api.resend.com；emailReady() 返回 false，sendEmail 返回 503 email_provider_not_configured。不要再向 owner 要任何邮件密钥。 — why: 本修复（2026-12-15）按后端合同移除了方案外发信端点；之前两条互相矛盾的 Never-do（Waffo 发信已接 / 请求 Resend 密钥）均被此条取代。发信只在 owner 批准邮件服务商并绑定密钥后，通过 email.mjs 内标记的 SWITCH 点两行改动接通。 (from run_91de5613-b67)
- 2026-12-15 · 不要再向 owner 要 Resend 密钥（RESEND_API_KEY）：邮件发信已改回方案内批准的 api.waffo.ai，用声明的 Waffo 平台密钥 PAYMENT_PRIVATE_KEY 发信，Resend 分支已废弃。 — why: pmq_95c638b1 的 RESEND_API_KEY 声明已被修复替换（email.mjs 曾连 api.resend.com，超出方案外契约，run_4f5d775a-235 已改接 Waffo）；site_secret_readiness 中也无 RESEND_API_KEY，且 Waffo 平台已持有 PAYMENT_PRIVATE_KEY。 (from dijiang:turn_e7a7c4f1774e479f90b3)
- 2026-12-15 · backend/email.mjs 发信必须走 api.waffo.ai（WAFFO_EMAIL_API_KEY），绝不能调 api.resend.com 或合同外主机；密钥未绑定时返回 503 api_key_missing 且不发起任何外网请求。 — why: 修复轮要求：早前修复把 api.resend.com 接进 backend/email.mjs 被后端合同拒绝（后端合同只声明 api.replicate.com/Waffo）；2026-12-15 改为 Waffo 发信并通过 check_backend 空水位验证。 (from run_f40bd0a0-d6f)

## Product decisions
_(none yet)_

## Open issues
- 2026-12-15 · face-generator/basic acceptance sample is self-contradictory: it demands equals "256x256" AND json-has-fields on the same trimmed [data-tool-output] string; QA probe parses JSON only from that trimmed text (not the regio (from run_52d2959b-c7c)

## Lessons
- 2026-12-15 · api.waffo.ai 在本站后端约定里仅限结账用途，不能用来发邮件；后端检查会拦截任何把 Waffo 当发信端点的写法。发信必须另选一个批准的发信服务（如 Resend），先由工程在后端契约里声明该密钥名，再用 request_secret 按声明名请站长填写。 — why: 两次构建都因方案外发信端点被后端检查拦下；避免后续工程再走 Waffo 发信的弯路。 (from dijiang:turn_ee5b526bd8a240f48e8c)
- 2026-12-14 · render_draft 的 html 参数会被存成占位引用文本，read_draft 读不出源码，SEARCH/REPLACE 会失配；重画首页必须在新一轮直接传完整 html + fresh:true，不要试图从占位引用做编辑。 — why: turn 1 传的 html 被存为占位引用，read_draft 只返回引用文本，三次 SEARCH/REPLACE 全部失配浪费渲染轮次。 (from run_fdf36946-f2e-design)
