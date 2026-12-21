# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-18 · 保留一个原生可用的选图入口，避免重复按钮并列，并保持品牌、导航和编辑参数清晰；保留预览、导出、登录和现有页面，仅采用所附样式，不更改功能、支付、登录、数据或文案，并保留现有全部改动等待人工验收。 — owner's words: "空态保留一个原生可用选图入口，避免与重复按钮并列，保持品牌、导航和编辑参数清晰。保留预览、导出、登录和现有页面。 仅采用所附样式，不更改功能、支付、登录、数据或文案。保留现有全部改动并等待人工验收。" — why: 这是针对“Photo to Watercolor”当前站点的明确修改与验收要求。 (from owner)

## Never do
- 2026-12-20 · Do not build pages for keywords outside the watercolor/painting conversion need, and never frame the local watercolor engine as an "AI generator" or attach paid full-size exports: the approved strategy is an all-free bro — why: A daily-growth page idea ("ai baby photo generator") was auto-blocked because it would add paid exports and mislabel the local engine; the site must stay all-free and truthful until the owner decides otherwise. (from dijiang:turn_96fe945cbbe340c58525)
- 2026-12-18 · Never re-show the hidden duplicate .wc-start "Choose photo" button to answer a "no controls above the fold" advisory: the visible LABEL.ss-file "Choose photo" and BUTTON.wc-sample "Try the sample" are the first-screen ac — why: Owner O1 requires one native photo entry with no duplicate buttons; a post-launch advisory on an older version (ver_03f23464-986) claimed zero fold controls, but Playwright hit-tests on the live ver_0346810e-183 show both controls visible and clickable in the  (from run_ca3f2e0c-7ec)

## Product decisions
- 2026-12-17 · 保留 Studio 每月 5 美元、每月 500 张、单次 20 张的批量档说明，不接入结账。 — why: 定价冻结稿明确暂不可购买；免费单图原尺寸导出不需要账号。 (from run_8c406d2c-f71-design)

## Open issues
_(none yet)_

## Lessons
- 2026-12-18 · Phone reading-order rules must not depend on :has() — set an explicit state class (wc-has-photo) from the same render state; and the site's color tokens (--line/--surface/--accent) live in recipeStyles :root in component — why: QA measured result-before-start at 390px while :has(> .wc-loaded) selectors looked correct; the explicit class fixed it (verified export 674 → stage 734 → result 937). A turn was spent hunting token definitions in CSS before finding recipe-styles.ts. (from run_2cc04faa-284)
- 2026-12-18 · Right after `wrangler deploy`, a Playwright probe can still read the previous CSS/HTML from Cloudflare's edge cache; re-measure after a short wait before concluding a fix had no effect. — why: The 16ch table-header rule measured 102px (unchanged) immediately after deploy in run turn 2, then 176px on the same Worker minutes later with no code change; a wrong "rule ignored" diagnosis nearly caused a needless revert. (from run_95a2cffb-a3c)
- 2026-12-18 · A watercolor export press legitimately fires a second task_start with retry:true (the full-resolution render is a real second processing job); the kit dedupes the two nested tool roots (#editor and .wc-tool-root) within — why: State-trace on the dev Worker showed idle→working (preview, 1 task_start) then success→working (export, task_start retry:true); the earlier minimal dump missed the retry only because it drained beacons ~500ms too early. Also: Playwright req.postData() is empty (from run_16e427cb-63b)
- 2026-12-18 · 首页必须渲染 content/home.json 的全部冻结区块（含 scene-adjustments、choose-a-frame、paper-and-color 及 export-limits 的 steps）；不要在 HomePage 里过滤区块把深度内容移到 /guide/。 — why: run_08fe7038-9b9 的过滤渲染方案在上线后触发 frozen words 560/1082 (<80%) 与三处锚点缺失两项 finding；恢复完整渲染后 64/64 冻结文案齐全、三个锚点跳转 top=0，构建检查通过。 (from run_96db9671-758)
- 2026-12-18 · Page-length repairs must not cut content/home.json sections: the frozen_copy_cut floor requires every approved section verbatim in order. Move depth by rendering it on /guide/ (HomePage filters scene-adjustments/choose-a — why: Cutting sections failed quick_check even with the copy duplicated on guide; restoring home.json verbatim and filtering only the render passed, and the home measured 4690px (5.2 screens) with details open vs 6327px before. (from run_08fe7038-9b9)
- 2026-12-18 · The post-launch advisory "first-screen-has-no-task-surface:939-chars-of-prose / cro-no-visible-cta" does not reproduce on ver_0346810e-183; do not rebuild or restyle the home first screen to answer it — why: live probes on preview and production at 1440×900 and 390×844, with JS and with JS disabled, all show the native picker (y≈383–451) and "Try the sample" (y≈496–608) above the fold with only 221–504 prose chars and zero JS errors; owner O1 also forbids restyling that empty state. (from post-launch repair)
- 2026-12-17 · Never clear a file input's value in onChange after reading the files; clear it in onClick before the picker opens instead, so the input keeps the chosen file. — why: QA's upload step requires el.files.length to equal the chosen count after dispatching change; clearing in onChange made the watercolor color sample fail with "the input kept 0 of 1" even though the tool rendered correctly. (from run_b6676b0e-c72)
- 2026-12-17 · Only .wc-tool-root may carry data-capability="watercolor"/data-operation; never stamp them onto #editor (ToolFrame) at runtime, and give ToolFrame the kit ss-stack class for mobile control gaps. — why: QA's setup-surface check counts same-page surfaces (found 2 when an effect duplicated the markers on #editor); B1 measured stacked controls touching at 390px until ss-stack gave 12px gaps. (from run_b6676b0e-c72)
