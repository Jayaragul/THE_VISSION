# Intelligence engine correction

The comparison baseline is commit `a6ff7e2`. This correction changes admission, classification, ranking and attribution without redesigning the pages. It adds one verified collection endpoint for a demonstrated gap in Anthropic research coverage.

## Reproduced causes

| Observation | Demonstrated cause | Correction |
| --- | --- | --- |
| Customer-service regulation leads the engineering briefing | The headline's “human agent” wording received maximum agent relevance. The homepage excluded project releases from its lead pool. | Contextual policy routing and reduced builder relevance for policy/business. Stable, significant project releases can lead. |
| SGLang 1.0 stays below visible technical slots | The exact stable tag was collected and selected, but a version-only title lacked technical keywords. | Release-channel parsing and configured repository topics identify major stable inference releases independently of their headline length. |
| Qwen 4 absent from visible slots | Its Hugging Face editorial announcement was already in the candidate pool and digest. The “Welcome …” headline had weak generic keyword scores. | Model-announcement event detection and a model-specific impact signal. No current headline is pinned. |
| Ash assigned to Models | Physical AI domain evidence did not override the generic model classification. | Physical AI and robot-learning phrases route to Robotics. Its author-hosted source remains explicitly attributed and receives no automatic primary-source trust. |
| PyTorch trunk builds promoted | Release-type parsing recognized alpha/RC wording but missed trunk/internal tags. | An editorial admission gate excludes internal builds, routine prereleases/patches and multi-story newsletters before ranking. Substantive security/capability releases can remain eligible. Raw Wire remains independent. |
| Privacy and newsletters routed into engineering desks | Single shared words and summary tokens outweighed the event's actual context. | Privacy/data-licensing and legal phrases take precedence over engineering keywords. Multi-story newsletters are excluded from curated admission. |
| Hosted/secondary reports inherit primary labels | Host-level trust treated every Hugging Face blog path as first-party. IEEE Spectrum lacked a publisher registry entry. | Root editorial posts are tier 2, author-hosted paths tier 3, and IEEE Spectrum is a tier-2 newsroom. |
| Anthropic's loss-curve article missing | The news collector monitors `/news`, which does not include all `/research` publications. | A dated research-card parser and separately verified research source. Publication dates come from card markup. |
| Four-times-daily collection claim | The Wire stamp described its fallback schedule and omitted the existing Digest cadence. | The stamp now describes the 30-minute Digest target and six-hour Wire fallback. The scheduled workflow was already half-hourly. |

The collected Gemini Live announcement is dated 18 November, and the OpenAI–AWS announcement 1 December. Both are outside the current 72-hour admission window on the audited 5 December collection. They were collected, rather than lost by fetch or classification. The window was not extended to re-present them as current developments.

## Decision model

`editorial.mjs` separates topic from event type. Topics describe policy, security, robotics, inference and other subjects. Event types include model announcements, major stable releases, feature releases, internal builds, policy developments, research contributions and capability updates. Eligibility is evaluated before digest ranking. Context evidence records the actual matched phrase or release channel.

Existing normalized signal weights remain configurable in `input/ranking.json`. Significant technical event types can raise the technical/relevance signals and receive a separately disclosed category adjustment. The adjustment is 0.10 for model releases, major versions, capability updates and security fixes, and 0.06 for research contributions. These are tested editorial hypotheses. Scores remain bounded to 0–1. Policy retains a place in the digest while technical candidates take precedence for the lead. No minimum numerical score is imposed. Admission gates, beat quotas, a five-event publisher cap, event grouping and featured-slot limits govern visibility.

## Actual traces and rankings

`generated/intelligence-review-traces.json` contains thirteen reviewed examples with source endpoint/method, fetch metadata, publication/discovery clocks, canonical URL, classification evidence, admission decisions, score breakdown, quota exclusions and rendered placement. Baseline selected-event scores come from persisted baseline output. Current traces distinguish the actual published event score from a separately labeled isolated-candidate recalculation.

| Example | Baseline published score | Corrected placement |
| --- | --- | --- |
| SGLang 1.0 | 0.605 | Inference and lead-eligible, visible above Wire |
| Qwen 4 editorial announcement | 0.439 | Models, visible above Wire |
| NVIDIA NIM throughput update | 0.651 | Inference, visible above Wire |
| MedGemma 2 | 0.683 | Models, visible above Wire |
| PyTorch trunk build | 0.628 | Editorially ineligible, retained in raw collection/Wire eligibility |
| California customer-service rule | 0.765 | Policy, below technical lead candidates |

Published-snapshot scores use their own collection clocks. Use the controlled corpus below for the same-input quantitative comparison. Ash is now in Robotics and the Claude jailbreak report in Security. Neither is manually forced into a homepage slot.

```sh
node tools/trace-intelligence.mjs --url https://github.com/sgl-project/sglang/releases/tag/v1.0.0
node tools/audit-coverage.mjs --url https://huggingface.co/blog/qwen4
```

## Labeled evaluation

`tests/intelligence/editorial-events.json` has 66 hand-labeled examples. Ten use saved source headlines; the remainder are explicitly synthetic, including canonical tracking-URL duplicates. Labels specify topic, editorial eligibility, graded relevance and importance. Synthetic URLs use reserved test domains and example repositories. Dates and latencies are controlled fixture inputs. The corpus was used during rule development and is not an independent holdout benchmark.

Baseline decisions were executed from Git commit `a6ff7e2` and frozen in `editorial-baseline.json`. Both versions receive the same labeled inputs and source assumptions. Normalization removes canonical URL duplicates before ranking. The ranking evaluation precedes production publisher/beat quotas and homepage composition.

| Metric | Baseline | Corrected |
| --- | --- | --- |
| End-to-end topic accuracy | 45.45% | 98.48% |
| Precision@5, relevance ≥2 | 100% | 100% |
| NDCG@10 | 0.89718 | 1.00000 |
| Important-event admission recall | 60% | 100% |
| Important-event recall@10 | 32% | 40% |
| Incorrect admission rate | 19.15% | 0% |
| Incorrect promotion rate@10 | 0% | 0% |
| Canonical duplicate rate@10 | 0% | 0% |
| Fixture median publication-to-discovery | 30 min | 30 min |

There are 25 unique important events and ten evaluated ranking slots, so recall@10 has a 40% ceiling on this corpus. The baseline already achieved perfect Precision@5. The fixture latency is not evidence of faster live collection. Live measurements remain in `generated/intelligence-metrics.json`. Canonical URL duplicate results do not establish general semantic clustering accuracy. The remaining classification disagreement is an ambiguous model rumor without explicit AI context; it is rejected by the relevance gate.

```sh
node tools/capture-editorial-baseline.mjs a6ff7e2
node tools/evaluate-editorial.mjs
node --test
node tools/evaluate.mjs
node tools/evaluate-intelligence.mjs
node tools/check-publication.mjs --mode digest
node tools/build.mjs
node tools/check-site.mjs
node tools/check-feeds.mjs
```

The frozen baseline capture is a maintainer command, not an automated CI step. Verify, Digest and Wire execute the new evaluator and its explicit regression thresholds. Existing newsroom evaluations and schema/archive checks remain in place.

## Scope, cost and remaining limits

No LLM, paid API, new infrastructure or product UI was introduced. One additional conditional research endpoint is polled on the existing schedule. Rules can still miss unfamiliar terminology, nuanced research significance and releases without accessible primary evidence. Root editorial versus hosted-author labeling describes provenance rather than independent factual validation. The current 10-year storage projection is near the configured hosting ceiling, so metadata/archive growth still needs monitoring. Source rate limits can delay coverage even when publication remains healthy. Primary documents outside the admission window are not replayed as fresh news.

Key changed source files are `editorial.mjs`, `classify.mjs`, `rank.mjs`, `frontpage.mjs`, `news-quality.mjs`, `source-formats.mjs`, `collector.mjs`, `coverage.mjs`, `intelligence.mjs`, `agent-feeds.mjs`, `wire.mjs`, `digest.mjs`, the trace/evaluation commands, source/ranking configuration, digest schema and three publisher/verification workflows. Generated reading pages and reports are rebuilt from those sources. `docs/CHANGED_FILES.txt` lists the full working-set changes.

## Verification record

The local regression suite passed 247 tests, the existing newsroom suite passed 24/24, and the new 66-event evaluation passed its configured gates. Source collection and publication passed with 68/69 healthy sources, one rate-limited Google News discovery query, 62 selected events and 27 publisher groups. The research endpoint returned a valid dated article collection. Reading-page, feed, workflow syntax and backup-recovery checks passed. Final hosted workflow results are available in GitHub Actions.

The live browser check confirmed SGLang as the lead, Qwen 4 and MedGemma in the visible model coverage, and the corrected cadence stamp. It also exposed a second internal branch format, viable/strict, which is now excluded alongside trunk and nightly builds. A targeted regression covers that format. Research reporting about access to evaluators no longer automatically receives a technical-contribution adjustment. With the latest hosted collection, the final local publication check passed with 69/69 healthy sources and 58 selected events.

The final selection correction also confines developer-tooling slots to Agents, Dev Tools and Inference. Regulatory investigations are routed to Policy using general legal/governance context, preventing unrelated chip-company governance reports from filling engineering slots. Baseline capture requires local Git history containing the specified commit. Labels and rules were refined during development, so a separate held-out corpus remains future evaluation work.
