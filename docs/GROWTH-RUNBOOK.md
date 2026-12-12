# MUSE gifts: daily GEO and buyer journal

Owner: this Codex chat. Business timezone: Asia/Dubai. Daily slot: 08:00 local.
Production: https://gifts.aimuse.ae/ and /ar/. Authoritative repository:
https://github.com/wangliang813565-ops/muse-corporate-gifts (main).
Local root: C:/dev/geo-upgrade-20260929/muse-corporate-gifts.
This runbook covers the Gifts part of the existing dual-site muse-geo task. Use the separate Toys release procedure for Toys.

### Reading routes and change notifications

Use guide_reading in data/gift_knowledge.json to match each guide to three distinct relevant blog slugs. When creating a post, give it a genuine path from an appropriate guide or existing article. Preserve the displaced article's discovery route. The published gift-guide.json and both language versions must agree. A past seasonal example must be dated.

For every production build, run `python scripts/indexnow.py prepare --build <audited-public-root>` before copying the entire Hugo output to staging. This reuses the existing site proof with state outside the release in C:/dev/geo-upgrade-20260929/muse-corporate-gifts/output/indexnow-gifts. Do not initialize again, upload state, commit the proof, or log its path. If state is missing restore the existing local backup. Do not point the Vercel CLI at the repository.

After verifying the deployment, run `python scripts/indexnow.py submit --local <build-audit.json> --live <fresh-https-audit.json>` to inspect the delta. Add `--send` only for the verified release. Both reports come from scripts/check_site.py. The live report expires after 15 minutes. Compare all pages and notify only new or changed buyer content. No scheduled resubmissions. Save the receipt outside the upload. HTTP 200 means received, 202 awaits key verification. Neither proves indexing. On timeout inspect pending.json and receipts before resolving, never retry blindly. Record removals separately for verification. See https://www.indexnow.org/documentation .

### Homepage quality follow-up — 2026-10-27

Read output/2026-10-27-home-quality-review.md together with the earlier index-investigation receipt. The company/about and gift-site privacy pages are substantive site information, not daily blog themes. Maintain their English/Arabic parity and homepage/author links. The gift site's optional analytics disclosure must match the consent implementation; do not restore links that describe the toy site's no-tracking setup as this site's policy. Keep the original site's contracts untouched. Original oud-burner images are design work, not proof of a delivered or tested physical order. Preserve the 29-product/9-occasion catalogue and distinct guides; the current duplicate-content audit did not justify mass deletion or canonical changes. Check actual Google recrawl and index status against this release, without attributing acceptance or non-indexing to an unproven quality penalty.

## One writer and existing release path

2026-10-28 discovery follow-up: the root sitemap is now a direct bilingual canonical URL set; the existing /en/sitemap.xml and /ar/sitemap.xml remain available for previously submitted records. Do not sum duplicate URL discovery across these three maps. The English map's /en/ location was not a proven Google submission error. The buying-guide hub is generated from gift_knowledge.json guide_hub and has distinct decision routes rather than copied homepage cards. Keep all five route targets valid, both languages and machine text aligned, and the calendar/technology/customisation navigation reachable. Read output/2026-10-28-discovery-review.md for deployment and GSC receipt; do not resubmit the root map daily or repeat the accepted calendar indexing request.

Use the native heartbeat attached to this chat; do not add a Windows task, GitHub article-writing schedule, or another content service.
Before editing, inspect git status, remote main, the latest deploy run, today's articles, and any in-progress work in this chat. A dirty tree is not permission to reset, discard, stage, or publish another owner's work. Resume the same unfinished article/deployment after an unknown result; do not create another one.

The sole article source is data/gift_knowledge.json (articles array). English and Arabic belong to one article id/topic_key/date. Generated content/en and content/ar Markdown, llms files and public gift-guide.json are outputs of scripts/sync_content.py. Change the source and run the builder; do not maintain a second editorial ledger.

## GEO first: actual buyer decisions

Respect robots, keep requests to the verified public host, use no more than five concurrent requests and a 30-second timeout per request. Prioritise machine-readable buyer facts and public evidence on every page, then verify the human reading and enquiry flow. Use the same visible content for both.

Run scripts/check_site.py --live once into output/YYYY-MM-DD-before.json using the actual project Python. Check every sitemap page, stable URLs, fragments, product and guide evidence, privacy links, language pairs, visible FAQ and schema, assets, feeds and machine text. Use the full_html_audit and passed flags together. Inspect the returned path and error for each finding. Pages are parsed once per run. Live asset and page reads use up to four concurrent connections. Keep the prior HTTPS and canonical checks. Source checks should use a clean build of the same version.

Use the question map and the latest report. Read actual buyer answers, not only scores or tags. Review one rotating decision cluster in depth: occasion/recipient fit; named product choices; brand packaging versus original manufacturing; samples/material/finish approvals; date-based planning; recipient handover. Fix factual or broken-link problems affecting the new work before publishing. Do not change crawler-training preferences, DNS or unrelated services as routine maintenance.

2026-10-16 onboarding identified an awaiting GitHub Pages certificate. One refresh was performed at 16:22:22 UTC; don't repeat it. By 21:57 Dubai the certificate was approved for gifts.aimuse.ae (expiry 2027-01-14), standard HTTPS returned 200, and the existing Pages API enabled enforcement. HTTP to the Arabic calendar URL returned 301 to the identical HTTPS path, then 200. Read the current state on subsequent runs; don't retain the earlier pending-certificate diagnosis as a current fault. Never bypass TLS or claim an API approval or HTTP readback alone proves production HTTPS and Google fetching.

Search indexing, impressions, clicks, AI citations and enquiries require actual Search Console/analytics/search-answer evidence. If unavailable they remain unknown. llms.txt, valid schema, crawlable HTML or a checklist score is not proof of citation, ranking or revenue. Do not invent statistics or promise inclusion in AI answers. Search crawlers and training crawlers are different; wildcard Allow already permits search bots.

## Actual Search Console baseline and follow-up

### 2026-10-31：把发现、实际抓取与索引版本分开核对

本次人工深查纠正了仅依赖 URL Inspection 的结论，证据见 `output/2026-10-31-crawl-investigation.md`。Crawl Stats（更新至 10/29）的 HTML 示例明确记录首页在 **10/28 08:00、Googlebot Smartphone、HTTP 200、刷新**；URL Inspection 仍显示 10/22 22:16:32、已抓取未收录。不能再说“10/22 后没有抓取”。界面时区未核实，不能据此认定取到了 10/28 11:38 Dubai 发布的某一版本。抓取成功也不等于索引处理完成。

英阿科技、日历及定制指南已出现在 **10/23 更新的“已发现—尚未编入索引”清单**；单页 URL Inspection 仍可能显示 Google 未知。保留两项的报告时间与原文，不将单页“未知”扩写成 Google 从未发现。10/31 科技指南 Google 智能手机版现场测试：HTTP 200、抓取和索引均允许、自指 canonical、正文可读、全部资源加载成功；这不等于常规抓取或已收录。其一次索引申请显示 reCAPTCHA 连接失败，已交本人接手；未确认受理前不记成功，若本人回复受理则保留该确认，不为补工具弹窗重复提交。

原每日 08:00 流程应同时核对三条证据：①地图读取/类型/发现数和“已发现未索引”实际 URL 清单；②主机可用性、robots 与 Crawl Stats 中实际 HTML 请求示例的 URL、时间、Googlebot、响应码、目的和报告更新日；③URL Inspection 的索引状态、索引版上次抓取、canonical。抓取报告有更新或与单页检查矛盾时必须展开 HTML 示例，不能只看汇总比例；示例不是完整日志，未出现某网址不等于从未抓取。相同日期未更新时可复用已保存的原始证据，报告其日期。

本轮抓取报告共 147 次请求、HTML 6 次，主机无可用性问题；404 共 6 次，展示的四个示例全为 `/favicon.ico`。原公共请求证实该资源 404，已增加真实方形多尺寸 ICO，并将所有页面的图标声明和检查器指向它。此缺陷与抓取队列/未收录原因分开，不能称为 Google 拒收全站的根因。根地图当前已处理 42 URL，保留原 sitemap 和核心一跳 HTML 内链，不为刷新日期重提地图或机械改写正文。

每日仍按原要求报告实际收录、GA4/WhatsApp 与 GSC Web 数据；必要时明确纠正前次“未抓取/未发现”的过度结论。技术修复验收、常规 Google 重抓、实际收录、流量和询盘分别接纳。Google 未说明的调度/索引决策原因保持未知，不猜处罚、配额或质量拒收。

Read the current GEO skill and its references/google-search-console.md before interpreting reports. The verified URL-prefix property is https://gifts.aimuse.ae/ (added 2026-10-16). The toys property is a different site. Keep static/google30d7c935c23d8f9a.html intact; the release checker verifies the exact public verification file.

Actual onboarding findings on 2026-10-16: ownership verification succeeded; Search performance and indexing reports are processing, so queries, page impressions, clicks and rankings are unavailable, not zero. Google AI inclusion inherits aimuse.ae and is currently Include; no policy change is needed. Absence of a separate AI performance report is not evidence of zero AI impressions.

Google's live inspection of the HTTPS homepage at 21:34 Dubai failed with an invalid server SSL certificate and a site-level indexing issue. Fix and verify the production certificate before requesting indexing. An accepted verification file or sitemap submission is not proof that HTTPS pages can be fetched or indexed. Check the sitemap's actual processing/discovery status after certificate recovery, and re-submit only if needed; don't repeatedly submit while the same transport failure remains.

The certificate and HTTPS enforcement recovered at 21:57 Dubai. Google's 21:58 live homepage test changed to URL can be indexed; the subsequent homepage indexing request was accepted into the priority crawl queue. English /en/sitemap.xml and Arabic /ar/sitemap.xml each processed successfully and discovered seven URLs (14 distinct pages in total). All fourteen production pages passed the strict HTTPS content audit. The 21:34 failure and initial zero-discovery index snapshot are historical evidence; check the latest receipts in output before acting on them. Keep Google fetch eligibility, requested indexing and actual indexed status separate. Do not re-request the same URL just because the earlier historical report says unknown.

First recovery checks: / and /ar/, then both languages of /guides/uae-corporate-gifting-calendar/, /guides/premium-technology-gifts/ and /blog/eid-al-etihad-2026-october-gift-plan/. These are business-priority entry points, not a performance ranking inferred from missing data. Use live inspection on a representative page after recovery, request indexing only when eligible, then accept sitemap discovery and later indexed status separately.

In the existing daily run, read fresh GSC data when available and retain the last real state if access or processing prevents it. Start with 28 complete PT report days and country/device/page/query filters appropriate to UAE corporate buyers; a new property may not yet support a comparable period. Preserve report range, filters, latest final/preliminary day and original evidence in the existing output folder. Google AI impressions overlap Web totals, and neither report proves qualified enquiries. Use observed page/query mismatches to select specific edits; use business research explicitly when observations are insufficient. No extra scheduler, account, permission or analytics service is required.

2026-10-18 actual follow-up: a fresh tab in the same authorised Chrome browser restored GSC reading after an existing-tab attachment timeout; no new login/credentials/permissions were needed. Web performance with the 28-day selector had a chart covering only 2026-10-15 PT, displayed zero clicks/impressions and no query rows. This is not a usable post-HTTPS-recovery comparison period; CTR and rank are not meaningful without impressions. Index overview remained processing. Homepage URL Inspection now says **Crawled - currently not indexed**, with successful Googlebot Smartphone fetch, crawling/indexing allowed, declared canonical https://gifts.aimuse.ae/ and Google-selected canonical the inspected URL; UI last crawl 2026-10-16 22:00:40 (display timezone unspecified). Do not describe the homepage as indexed or its current fetch as SSL-failed. No repeat indexing request was made. Language sitemaps still show success, seven discovered each, last read 2026-10-16; that snapshot does not reflect later source page additions. Google AI inclusion was also re-read: inherits aimuse.ae, effective Include; settings unchanged. Evidence: output/2026-10-18-gsc-readback.txt. Comprehensive content work is based on verified catalogue and buyer-question gaps, not invented query rankings.

## One useful theme each Dubai day

### 2026-10-27：收录故障优先于日更数量

王亮要求查清索引申请报错并处理实际收录、流量问题。本轮暂停新博客；后续每日原流程先读 `output/2026-10-27-index-investigation.md` 及最新证据，处理未闭环的抓取、提交和核心采购页面问题。不得以新增一篇博客代替故障处理，也不为完成数量机械发文。已有指南能回答的问题更新原页；确有新的采购决策和事实依据时才新增主题，每个 Dubai 自然日仍最多一个英阿双语主题。保留每天 08:00 的原监控、访问/WhatsApp 简报和观察范围，不新增调度。

已实测：2026-10-27 节庆日历 Google 现场测试抓取成功、允许索引、canonical 自身；索引申请失败同时显示“无法连接到 reCAPTCHA 服务”，正常刷新后重现。将此记录为浏览器至 Google 验证服务的提交阻点，不能称为本站证书/robots 阻挡、配额超限或 Google 全站故障。未收到“已受理”前不记成功；先接回本人验证结果，不反复自动点同一申请，不绕过验证码或浏览器安全门。实际收录与请求受理分开回读。

本人随后在本聊天明确回复“已显示请求已受理”。按本人确认记录该次受理；自动回读未看到成功弹窗，不能伪装成工具独立验收。不要为重获弹窗重复提交此网址；下轮只读实际抓取/收录状态。

首页采购指南区固定链接五个既有核心指南，最新博客单列；文章推荐按共同产品匹配并保留定制采购入口。检测此结构不被日期排序挤走。任何链接改进都不等于已经收录或获得流量。

Check every existing topic_key, id, slug and date first. At most one new blog theme per local date, with English and Arabic released together. The builder rejects duplicate themes and duplicate blog dates. It does not generate articles. Near-duplicate questions require editorial review even when the keys differ. Stable guides are updated in place; do not turn minor updates into a new article or change old dates just for freshness.

Choose a purchase decision that adds something useful: a comparison, recipient distinction, concrete selection or approval checklist, project sequence or seasonal timing. Start with a direct answer and link selected current product IDs to the collection and project brief. Match the current 29-product selection, including Chinese technology/manufacturing strengths and the three MUSE architectural oud forms. No date-fruit gifts, public prices, budget fields, invented inventory, universal MOQ, promised turnaround, brand dealership, certifications or customer cases. Personal-care gifts require recipient preference; games are not automatically suitable for children.

Verify changing facts from current official sources. Religious holiday dates follow UAE announcements. Distinguish annual occasion dates, that year's campaign window, procurement start and actual handover date. China factory holiday/shipping constraints are project planning considerations, not a promise of fixed production duration. Localise packaging/greetings for the UAE; do not reuse Chinese holiday imagery.

Article shape: id, kind=blog, topic_key, date (Dubai YYYY-MM-DD), published_at (actual planned first publication timestamp with +04:00), stable slug, existing image, related products, locales.en/ar. Each locale has title, description, answer, sections (title, paragraphs, bullets), faq (q,a), sources (title,url). Keep detailed internal source notes in the working report, not public copy. Meaningful revisions use updated_at only; preserve first publication date.

Possible distinct future questions, subject to existing-topic and evidence checks:
- UAE Flag Day team gifting: one coherent identity with restrained branding.
- Ramadan host gifts: qahwa service versus architectural oud burner.
- Eid employee gifts versus family gifts; personal preference and age fit.
- EKETOP kinetic top versus a smart puzzle for desk gifting.
- Laifen personal-care gifts: recipient choice and presentation decisions.
- Audio and wearable gifts: phone compatibility and recipient interests.
- Business-travel gifts: power accessories, luggage and packing decisions.
- Coffee enthusiasts: portable espresso versus manual grinder.
- Engineering clients: HOTO tools versus original precision-made desk pieces.
- Property handovers: useful tools, glass hospitality or leather presentation.
- Sample approval: artwork, material, finish, contents and packing checklist.
- Arabic and English names: a recipient proofing workflow.
- One campaign, employee/client/VIP tiers, consistent presentation.
- Packaging that remains useful after the event.
- Reordering the same corporate gift: retain the approved specification.

## Build, check, publish, read back

Python: C:/Users/wlang/AppData/Local/Microsoft/WindowsApps/PythonSoftwareFoundation.Python.3.13_qbz5n2kfra8p0/python.exe (use -X utf8).
Hugo: C:/dev/geo-upgrade-20260929/tools/hugo-0.159.2/hugo.exe.

1. Run Python scripts/sync_content.py; build Hugo with --minify to a task-specific output build folder (not another dev server's public folder).
2. Run scripts/check_site.py --build BUILD --output output/YYYY-MM-DD-build.json. Review EN/AR visible copy, sources, product fit and dates manually; the script cannot prove factual or translation quality.
3. Save the current production deployment ID and source SHA. Commit the reviewed files and push this repository's main. The production host is now Vercel in the **MUSE Gifts and Blind Boxes** team (scope `muse-gifts-blindbox`, team `team_3Vh1kX2uZo3u09bqe2Gl5uJE`, project `muse-corporate-gifts`, ID `prj_0xCKgUZoATJcHo9QMZXibJKt0ZD7`). GitHub is the source repository. Its manual Pages workflow is retained for recovery only. The previous team and Pages releases are historical, not evidence of a current release.
4. Deploy the tested static output using the local authenticated Vercel CLI. Create a fresh directory under ignored `output/` for the release, with only the audited Hugo output under `public/` and a copy of `ops/vercel-static.json` named `vercel.json` next to it. From that directory run `vercel link --project muse-corporate-gifts --scope muse-gifts-blindbox --yes --non-interactive`, verify both IDs in `.vercel/project.json`, then run `vercel deploy --scope muse-gifts-blindbox --prod --yes --non-interactive --meta sourceSha=<full-remote-main-SHA> --format=json`. Save the receipt outside the upload directory. Never pass the source tree or the parent output folder to deploy.
   Read back the same deployment's READY state, team, project, sourceSha and active domain. After an uncertain result inspect existing deployments before retrying. Run `scripts/check_site.py --live --output output/YYYY-MM-DD-after.json` and verify the edited English/Arabic pages, canonical URLs, contact paths, feeds and machine index on https://gifts.aimuse.ae/. The production domain must serve Vercel over verified HTTPS, without a noindex header. The secondary vercel.app host sends noindex. If a release regresses the site, use the preceding verified Vercel production deployment while preparing the precise source fix.
5. If the new change causes a failure, revert only its exact commit through the same release route, preserving other writers. No broad reset or domain rebinding.
6. Record this same day's theme/URLs/source/revision/deployment/checks in output/YYYY-MM-DD-run.md. An existing blog date means finish its pending acceptance, not create a second article.

User authorisation covers this daily gift blog and GEO maintenance on this public site. It does not cover new accounts, spending, outbound messages, a new analytics service, unrelated site publication or permission changes. Normal publication does not need repeated approval. The initial manual release is not the next natural daily run. Keep the native schedule enabled after first publication, and accept its first actual trigger separately.

## Old toys blog relationship

Read-only inspection on 2026-10-16 found latest toys blog articles dated 2026-09-28. The historical producer was Hermes blog-weekly (Monday/Thursday); current upstream host status is unknown. This gift site does not copy its whole articles or claim the old chain is working. During daily topic research check its latest public blog; reuse a relevant topic only if it answers a different real corporate gift question with fresh original EN/AR content. Keep each site's canonical and purpose distinct. Do not modify the old scheduler or old site without its specific scope being authorised.

## Notifications

Remain quiet for unchanged GEO state. For a successful new blog, a short link is enough. Notify once for a new fault, material change, unresolved fact/permission issue, or needed user action. Do not send repeated unchanged TLS reminders. Do not create a new chat, archive this chat, or silently stop the daily schedule.

## Visit analytics and daily brief — authorised 2026-10-24

Wang Liang explicitly requested connecting visit statistics and including a concise daily summary. This supersedes the earlier no-new-analytics limitation for this specific gifts site setup and the links-only notification rule. Use the existing Google Analytics account 397996752 (liangwang), dedicated property **560591849**, web stream **16191730748**, measurement ID **G-CYNETCQ51B**, reporting timezone **Asia/Dubai**, currency AED. Do not use EVPlus property 541684031 or its traffic as gift-site data. No new account, credentials, users, Ads link or paid service is part of this setup.

Production templates load the tag only on gifts.aimuse.ae and after explicit analytics consent. English/Arabic choices, purposes and withdrawal are available in the on-page notice and footer Cookie settings. Automatic enhanced measurement is disabled in the stream; no automatic form/outbound-link collection, project briefs, WhatsApp text, names, email addresses or phone numbers are sent. Page URLs omit query strings/fragments, referring URLs are reduced to origin, advertising signals are disabled and cookies are scoped to this subdomain. Consent is remembered for 180 days; analytics cookies expire after 180 days without renewal. Therefore reports cover consenting, unblocked measured visits, not every visitor. No historical traffic can be recovered before collection started.

Read the authorised Analytics UI at https://analytics.google.com/analytics/web/#/a397996752p560591849/reports/intelligenthome and its reports. Record the exact observed metric name: total users or active users are not interchangeable; views are page views, sessions are separate. In each existing daily run, report 2–4 short lines with the latest complete Dubai date and available 7-day totals, top pages and source/country when supported, separately from GSC impressions/clicks with PT dates. A newly created property's pre-installation zeros do not prove no visitors. Processing or unavailable data remains unavailable; realtime tests are labelled operator verification, not customer acquisition. Do not manufacture a complete-day figure from the realtime window. Preserve UI evidence and report ranges in the existing output directory. Same-day duplicate runs reuse the brief unless something material changed.

Initial implementation, deployed tag, first received visit and the next natural daily analytics readback are separate acceptance steps. The current setup receipt is output/2026-10-24-analytics-setup.md. Retain the original schedule and publication workflow. Rollback only this setup commit if it causes a regression; the resource may remain unused without affecting other properties.

### WhatsApp clicks and Google/AI acquisition — authorised 2026-10-24

The owner explicitly requested contact-button clicks by page and source in the same daily brief. The consent-gated custom event is `whatsapp_click`. It covers floating, footer, home-contact, guide/article and reviewed-brief links in both languages; preparing a brief is not a click. `cta_placement` values are `floating`, `footer`, `home_contact`, `guide_article`, `reviewed_brief` (fallback `other`). Register this as an event-scoped custom dimension named **WhatsApp button placement** in property 560591849. The standard Page path and screen class / Page location dimensions identify the clicking page. No outbound link URL, WhatsApp message, selection or form field is sent. Keep enhanced measurement off. Opening WhatsApp is a measurable intent action, not proof that a message was sent, received, qualified or converted into a sale. Do not label this event `generate_lead` or mark it as a completed enquiry.

Daily acquisition read: use **Traffic acquisition**, **Session source / medium** (not First user source), sessions and users. Select `whatsapp_click` in the Event count selector once processed. For the exact page × source breakdown, use a free-form Exploration with rows **Page path and screen class**, **Session source / medium**, and optional **WhatsApp button placement**; values **Event count**, **Total users**; filter **Event name exactly matches whatsapp_click**. This counts clicks and distinct clicking users, including when entry and click pages differ. Read unfiltered traffic separately; filtered click-event users are not all visitors. If reporting a session click rate, divide sessions with at least one click by all measured sessions for the same dates/source; do not use clicks/views or clicking users/sessions as a conversion rate. Standard/custom-dimension processing may take 24–48 hours; preserve missing/thresholded/unavailable as such, never fill it with zero or realtime counts.

Prioritise `google / organic` separately from paid/other Google sources. Aggregate AI only from observed attributable sources such as chatgpt.com, chat.openai.com, perplexity.ai, gemini.google.com, copilot.microsoft.com, claude.ai, chat.deepseek.com or doubao.com (including legitimate subdomains). Preserve raw source/medium evidence; a generic google or bing source does not identify its AI interface. Google AI Overviews/AI Mode cannot be isolated from ordinary Google organic here. `direct / (none)` and missing referrers may include AI apps or privacy-stripped traffic, so report them as direct/unidentified, not evidence of no AI traffic. These are referred visits, not proof of citations. Query strings/UTM labels are deliberately omitted by the privacy implementation; do not claim complete campaign or AI-link attribution, and do not guess sources for visitors consenting only after internal navigation.

In the existing 08:00 Dubai notice, use up to four concise lines: (1) exact complete-day and available 7-day visit/view/session totals; (2) WhatsApp clicks and clicking users plus top clicking pages; (3) Google organic and identifiable AI visits/clicks with leading source names; (4) GSC impressions/clicks with its distinct PT range and brief data limitations when applicable. Combine with any blog link. First-day operator checks must be explicitly separated; do not subtract a whole user/session from organic traffic without an isolating report. Save screenshots/actual report ranges in output. Setup and test evidence: **output/2026-10-24-whatsapp-setup.md**. The next natural 08:00 readback remains a separate acceptance item; no extra scheduler or WhatsApp message test is authorised.

Implementation references: https://developers.google.com/analytics/devguides/collection/ga4/event-parameters and https://support.google.com/analytics/answer/11080067 .
