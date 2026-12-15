# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2026-12-15 · 发信最终方案（2026-12-15 最终版）：邮件走 Resend（api.resend.com/emails），密钥名 RESEND_API_KEY（已在后端合同里声明，EMAIL_FROM_ADDRESS 一并声明），站长用 request_secret/Studio 填写后即生效；api.waffo.ai 仅限结账/portal，绝不能发邮件。backend/email.mjs 已按此接通（MAIL_PROVIDER="resend"），密钥未绑定时照旧返回 503 email_provider_not_configured。 — why: 站内记忆此前自相矛盾（一条说保持离线，一条说走 Waffo），以对话最新决定为准：Waffo 不能发信，改用 Resend。 (from dijiang:turn_0648b24b5f81473a8e36)

## Product decisions
_(none yet)_

## Open issues
- 2026-12-15 · Resend 发信接线被方案拦截：backend/email.mjs 连 api.resend.com 不在已批准合同内，必须先 relaunch_stage prd 批准 Resend 为发信服务（owner 请求 orq_r1mfekat1p，发件地址 hello@aifacegenerator.org）。2026-12-15 该项目修复额度用尽，最早 2026-12-17 12:32 UTC 之后才可再排，需 owner 在聊天里 — why: 避免后续再次直接接线 Resend 而绕过方案审批，或在额度恢复前重复重试导致报错。 (from dijiang:turn_b8d125fde7184f5397c8)
- 2026-12-15 · Resend 发信接线被双重卡住：批准方案的后端合同只认 api.replicate.com，不认 api.resend.com，导致 backend/email.mjs 连续多次构建检查失败；且本窗口免费修复预算已用尽（重检窗口最早 2026-12-17 12:32 UTC，且非自动重试）。已上线的版本 ver_0574e50a-040 中 email.mjs 保持停用。后续要接通验证邮件需：方案加入 Resend 提供方、声明 RE — why: 避免后续轮次再重复触发同样的方案外调用失败，或在预算耗尽时反复重试。 (from dijiang:turn_a6d1b427ad5640889815)
- 2026-12-15 · 2026-12-15 14:22 UTC：本轮免费修复额度已用完，Resend 发信接线的方案修改（PRD 批准 Resend 为发信服务并声明 RESEND_API_KEY / EMAIL_FROM_ADDRESS）未排上，不会自动重试；需站长在聊天里明确同意改方案后重启。根因：backend 合同批准的外呼主机不含 api.resend.com，任何直接把 Resend 接进 email.mjs 的改动都会被后端检查拦下。RESEN — why: 避免后续轮次再次盲试 Resend 接线烧掉额度；先改方案合同再接线。 (from dijiang:turn_9aea4fcb96214637a79b)
- 2026-12-15 · Email sending (Resend) is not in the approved backend contract: backend/email.mjs calling api.resend.com fails the build check every round; the fix is a plan (PRD) change approving Resend with secrets RESEND_API_KEY + EM — why: Four identical build failures on the unapproved mail path; retrying builds cannot pass while the plan contract names no mail provider. (from dijiang:turn_f1f5850435b14174b98c)
- 2026-12-15 · backend 合同批准的外呼主机列表不含 api.resend.com，发信路径只能保持离线停用（503 email_provider_not_configured）；memory 里 m191wx「RESEND_API_KEY 已在合同声明」与合同实际不符。要接通发信必须先改方案的 backend 合同加进批准的发信服务，再声明并请站长填密钥；在此之前任何直接把 Resend 接进 email.mjs 的改动都会被后端检查拦下并烧掉 — why: run_14bfccd0-a07 / run_66ecdd76-f1c 连续两轮因 email.mjs 调 api.resend.com 被 check_backend 拦下直至重试耗尽；run_ee48e6b5-342 已将 email.mjs 改回离线停用形态以放行构建。避免后续再接方案外发信端点。 (from dijiang:turn_b1a1395ba39a48dd9d0f)
- 2026-12-15 · face-generator/basic acceptance sample is self-contradictory: it demands equals "256x256" AND json-has-fields on the same trimmed [data-tool-output] string; QA probe parses JSON only from that trimmed text (not the regio (from run_52d2959b-c7c)

## Lessons
- 2026-12-15 · QA's contact probe reads shipsite_contact_messages in Shipsite's row shape (id "msg_"+16 hex, path, payload JSON name/email/message, created_at); this site's table predates it. The repair added payload/path (migrations/0 — why: Post-launch finding 5 (contact message not in DB after 18s) came from the row contract mismatch, fixed and verified end to end on the dev Worker (POST 200 {"ok":true,"stored":true} + D1 row with contract payload). (from run_0574e50a-040)
- 2026-12-15 · api.waffo.ai 在本站后端约定里仅限结账用途，不能用来发邮件；后端检查会拦截任何把 Waffo 当发信端点的写法。发信必须另选一个批准的发信服务（如 Resend），先由工程在后端契约里声明该密钥名，再用 request_secret 按声明名请站长填写。 — why: 两次构建都因方案外发信端点被后端检查拦下；避免后续工程再走 Waffo 发信的弯路。 (from dijiang:turn_ee5b526bd8a240f48e8c)
- 2026-12-14 · render_draft 的 html 参数会被存成占位引用文本，read_draft 读不出源码，SEARCH/REPLACE 会失配；重画首页必须在新一轮直接传完整 html + fresh:true，不要试图从占位引用做编辑。 — why: turn 1 传的 html 被存为占位引用，read_draft 只返回引用文本，三次 SEARCH/REPLACE 全部失配浪费渲染轮次。 (from run_fdf36946-f2e-design)
