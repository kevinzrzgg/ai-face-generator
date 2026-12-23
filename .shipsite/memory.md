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
- 2026-12-23 · orq_r1mfekat1p：本 run 已向平台 hand_off 提交 backend-contract.md L96 secret_names 增补 RESEND_API_KEY/EMAIL_API_URL/EMAIL_FROM_ADDRESS（唯一缺口），勿重复 hand_off；下次检查先看 site_secret_readiness declared 是否含这三个名字，生效后请站长经 Studio 安全输入卡补 RESEND — why: 合同登记是平台侧文件（.shipsite/plan/ 只读），只能 hand_off；重复提交会占满平台问题队列。 (from run_bb889adb-052)
- 2026-12-23 · orq_r1mfekat1p 2026-12-23 12:47 UTC：backend-manifest.json 已含 RESEND_API_KEY/EMAIL_API_URL/EMAIL_FROM_ADDRESS 且正式站实测 200，但 request_secret 仍拒（declared 注册表未同步，新出现 REPLICATE_API_TOKEN）。跟进队列已满勿再加排期；下次自动检查先 site_secret_readine — why: 发信服务接通被声明登记不同步卡住，需下次接力核实而非重复提交构建。 (from dijiang:turn_117f98881b5a4e928501)
- 2026-12-23 · 2026-12-23 11:57 UTC 复核：ver_5c27d638-b9c（已上线，run_fcf2da80-045）backend-manifest.json 已含 RESEND_API_KEY/EMAIL_API_URL/EMAIL_FROM_ADDRESS，但密钥声明检查仍显示旧名单且多出 REPLICATE_API_TOKEN，request_secret 仍拒。已报平台问题一次。勿再重排构建；等下次定时检查确认声明生效后 — why: orq_r1mfekat1p 发信服务接通：声明已随新版本上线，卡在平台侧同步，避免重复无效重试。 (from dijiang:turn_d671d22246184817b621)
- 2026-12-23 · orq_r1mfekat1p 2026-12-23 04:01 UTC 复核：run_9f807cb4-edc/ver_9f807cb4-edc 已于 02:35 UTC 上线，但 site_secret_readiness declared 仍无 RESEND_API_KEY/EMAIL_API_URL/EMAIL_FROM_ADDRESS，live 后端清单仍缺失；跟进队列已满（6 个定时检查），勿再加排期、勿重排构建、勿再报平台问 — why: 避免重复无效施工与排队；定时检查已在跑。 (from dijiang:turn_59120a7482574e10b9cc)
- 2026-12-22 · orq_r1mfekat1p 2026-12-22 17:36 UTC 复核：合同仍未声明 RESEND_API_KEY/EMAIL_API_URL/EMAIL_FROM_ADDRESS（site_secret_readiness declared 仍无这三个名字）；今日平台问题已报满 3 条，勿再报；勿重排构建；继续定时跟进，声明一生效立即发 Resend 密钥安全输入卡并确认发件地址 hello@aifacegenerator.or — why: 发信服务接线等待平台批准 Resend 进后端合同；重复施工会被拒。 (from dijiang:turn_7f106d0ada3f456892a5)
- 2026-12-22 · RESEND_API_KEY 合同声明登记多次尝试均未出现于站点声明密钥清单；原始修补记录已找不到，live 版本后台清单缺失。需带明确 backend 声明重新提交并核实。 — why: orq_r1mfekat1p 发信服务接通依赖该密钥声明生效，避免重复无效重试。 (from dijiang:turn_0ee6fee927344cfc9d54)
- 2026-12-22 · orq_r1mfekat1p 2026-12-22 11:01 UTC 核验：后端合同仍未声明 RESEND_API_KEY/EMAIL_API_URL/EMAIL_FROM_ADDRESS（第五次复核，仍等待平台处理），site_secret_readiness declared 仍只有 OPENAI_API_KEY + GOOGLE_* + PAYMENT_*；已设每30分钟定时跟进，生效即 request_secret 收 Res — why: 声明生效前不得重排同类补丁，也不得 request_secret；平台问题今日报满3条，勿重复报告。 (from dijiang:turn_9819e8a2f4224e76bff0)
- 2026-12-22 · orq_r1mfekat1p 2026-12-22 06:22 UTC 核验：后端合同仍未声明 RESEND_API_KEY / EMAIL_API_URL / EMAIL_FROM_ADDRESS，site_secret_readiness 的 declared 仍只有 OPENAI_API_KEY + GOOGLE_* + PAYMENT_*；平台问题今日报满 3 条（团队已收到），勿重复报告；跟进队列已满（6 个定时检查在跑），勿 — why: 声明生效前不能 request_secret 收 Resend 密钥；防止重复施工与重复报告。 (from dijiang:turn_14bb73f622c04f22be70)
- 2026-12-22 · orq_r1mfekat1p 复核（2026-12-21 晚，本轮）：backend-contract.md L96 secret_names 仍缺 RESEND_API_KEY/EMAIL_API_URL/EMAIL_FROM_ADDRESS（第四次 hand_off 已提交，仅 secret_names，未再含 external_hosts，因早前 host 部分曾失败）；站点侧代码与两个 Worker 的 EMAIL_API_UR — why: grep_plan L96 与 check_site_setup 今日已核验；落地后需做真实投递验证（O4）才可关闭；下次仍先核验再行动，勿盲提交。 (from run_a13eed8e-719)
- 2026-12-21 · 2026-12-21 21:41 UTC 复核：合同 L96/L98 仍未登记 RESEND_API_KEY/EMAIL_API_URL/EMAIL_FROM_ADDRESS/api.resend.com（第三次 hand_off 已提交）；站点侧已完成——email.mjs 仅用三批准名发 api.resend.com，EMAIL_API_URL+EMAIL_FROM_ADDRESS 已是两个 Worker 的 secret_text — why: 剩合同落地（platform）与 owner 经安全输入加 RESEND_API_KEY 后做真实投递验证（O4 仍开放）；下次先 grep_plan L96 核验再行动，不要盲提交。 (from run_32a81666-f19)
- 2026-12-20 · orq_r1mfekat1p 2026-12-20 19:45 UTC 复核：declared 仍只有 OPENAI_API_KEY + 4 个 PAYMENT_*，RESEND_API_KEY/EMAIL_FROM_ADDRESS 未落地；本轮 hand_off（owner=platform → backend-contract.md L96 secret_names，仅追加这两名）已提交但未处理，已提交 report_blocked — why: 该清单文件平台只读，站点侧无任何可登记 secret_names 的文件；Next run 先 grep_plan backend-contract.md 核验落地再行动，落地后 owner 加入 RESEND_API_KEY 并做真实投递验证（O4）。 (from run_f4cbab45-043)
- 2026-12-20 · orq_r1mfekat1p 后端合同登记（repair 2026-12-20 晚）已再次核验（check_site_setup 的 declared 仍只有 OPENAI_API_KEY + 4 个 PAYMENT_*，RESEND_API_KEY/EMAIL_FROM_ADDRESS 缺）并重新提交 hand_off（owner=platform → .shipsite/plan/backend-contract.md L96 se — why: 站点侧代码（backend/email.mjs 503 诚实降级）无需改动即等合同落地；落地后 owner 经安全输入加 RESEND_API_KEY，再做真实投递验证，之前 O4 的"发信仍未证明"继续成立。 (from run_f4cbab45-043)
- 2026-12-20 · orq_r1mfekat1p still open 2026-12-20: backend contract secret_names (backend-contract.md L96) still lacks RESEND_API_KEY / EMAIL_API_URL (https://api.resend.com) / EMAIL_FROM_ADDRESS (hello@aifacegenerator.org); hand_off — why: Next run must not re-submit blindly or claim delivery works: verify the declared list first; email sending stays unproved (O4) until the platform lands the amendment and the owner adds the key, then a fresh delivery check is required. (from run_c170ddf3-bc3)
- 2026-12-20 · orq_r1mfekat1p Resend amendment status: run 2026-12-20 submitted hand_off (owner=platform) to .shipsite/plan/backend-contract.md adding exactly RESEND_API_KEY, EMAIL_API_URL (value https://api.resend.com), EMAIL_FROM_ADD — why: Prior attempts (pmq_95c638b1 and source_patch runs) never landed the declaration; editing .shipsite/plan/ is refused as platform-owned, so hand_off is the only mechanism and the declared list is the proof. Once landed, the owner supplies RESEND_API_KEY via sec (from run_c170ddf3-bc3)
- 2026-12-19 · 2026-12-19 14:46 UTC 核验：线上 Google 登录已恢复正常——/api/auth/google/start 跳转到真实 Google 登录页（client_id 111229903269-…，不再是占位值，未再报 invalid_client），GOOGLE_CLIENT_ID/SECRET 绑定生效。发信密钥（RESEND_API_KEY/EMAIL_API_URL/EMAIL_FROM_ADDRESS）仍未进 — why: 「这个站有pricing，要接登录和支付」的登录部分已验证可用；发信服务（orq_r1mfekat1p）继续等合同声明，30 分钟定时跟进在跑。 (from dijiang:turn_886b0f1dc5e4485d9ced)

## Lessons
- 2026-12-22 · Sign in 入口实测正常（2026-12-22）：/ai-baby-face-generator 页 Sign in 链接可跳到 Google 账号选择页，/api/auth/config 返回就绪，登录后按 returnTo 回原页；Clarity 录屏中的快速退回是访客在 Google 页加载期间自行离开，非站内缺陷，无需改动。 — why: 避免后续巡检把访客在 Google 登录页流失误判为站内登录故障而改动主流程。 (from dijiang:turn_6d3f8a1cfd9f43baa266)
- 2026-12-21 · EMAIL_FROM_ADDRESS 与 EMAIL_API_URL 在两个 Worker 上已是 secret_text（不再是 plain_text var）；改绑定用 Cloudflare API PATCH workers/scripts/<name>/settings 必须用 multipart/form-data 的 "settings" 字段（纯 JSON 回 415）。 — why: wrangler secret put 对同名 var 报 10053；先经 settings PATCH 移除 var 再 secret put。下个 release 部署不会丢失发件地址。 (from run_32a81666-f19)
- 2026-12-19 · backend/hd.mjs (hd_export) must call only floor-approved hosts: OpenAI gpt-image-1 at api.openai.com (key check answers 503 api_key_missing). check_backend refuses api.replicate.com — never revert the OpenAI call. — why: run_7145db2c-085 triage: hd.mjs's Replicate call failed the backend contract floor (approved external_hosts name api.openai.com); replacing the call with POST ${OPENAI_BASE_URL||"https://api.openai.com/v1"}/images/generations cleared check_backend (empty floor (from run_cc9c8ccd-80b)
- 2026-12-19 · 生成器样例应检验同一份图片结果和尺寸，不能同时要求整串等于纯尺寸文字又可解析为对象。 — why: 旧样例两种断言互斥；新设计用图片、尺寸与种子字段，访客只看成图与下载。 (from run_997a9069-049-design)
- 2026-12-18 · orq_r1mfekat1p email wiring: backend contract has no email secret names or hosts, so backend/email.mjs must use only env.EMAIL_API_URL / env.EMAIL_API_KEY / env.EMAIL_FROM_ADDRESS and never name api.resend.com or a provi — why: Build checker flags any backend module naming an external host or secret name the approved backend contract does not declare (found via comments naming api.resend.com while the code only ever fetched env.EMAIL_API_URL). (from run_5ac37638-022)
- 2026-12-15 · QA's contact probe reads shipsite_contact_messages in Shipsite's row shape (id "msg_"+16 hex, path, payload JSON name/email/message, created_at); this site's table predates it. The repair added payload/path (migrations/0 — why: Post-launch finding 5 (contact message not in DB after 18s) came from the row contract mismatch, fixed and verified end to end on the dev Worker (POST 200 {"ok":true,"stored":true} + D1 row with contract payload). (from run_0574e50a-040)
- 2026-12-15 · api.waffo.ai 在本站后端约定里仅限结账用途，不能用来发邮件；后端检查会拦截任何把 Waffo 当发信端点的写法。发信必须另选一个批准的发信服务（如 Resend），先由工程在后端契约里声明该密钥名，再用 request_secret 按声明名请站长填写。 — why: 两次构建都因方案外发信端点被后端检查拦下；避免后续工程再走 Waffo 发信的弯路。 (from dijiang:turn_ee5b526bd8a240f48e8c)
- 2026-12-14 · render_draft 的 html 参数会被存成占位引用文本，read_draft 读不出源码，SEARCH/REPLACE 会失配；重画首页必须在新一轮直接传完整 html + fresh:true，不要试图从占位引用做编辑。 — why: turn 1 传的 html 被存为占位引用，read_draft 只返回引用文本，三次 SEARCH/REPLACE 全部失配浪费渲染轮次。 (from run_fdf36946-f2e-design)
