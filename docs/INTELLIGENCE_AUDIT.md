# Intelligence engineering audit

Audit baseline is main `51e75ff` on 5 December 2026. The application is a dependency-free Node static publisher. GitHub Pages serves persisted files. Its separate presence service uses a Worker and D1 solely for approximate visitor sessions. News does not use that database.

## Findings

| Severity | Evidence | Root cause | Change and expected impact |
| --- | --- | --- | --- |
| P0 | `tools/harvest.mjs` calls `Promise.all` over every endpoint. `fetchText` sends no validators. | No per-source due time, cache or concurrency bound. | Persist conditional request state, bound requests, retain provenance and expose attempts separately from content dates. |
| P0 | `digest.yml` runs every two hours. `wire.yml` runs every six hours and calls build without digest. | Wire and briefing refreshes are independent. A Wire run can collect an announcement that remains absent from the current digest until its next run. | Half-hour briefing schedule with source-specific intervals. Preserve Wire fallback. |
| P0 | Controlled baseline scores with equal time and tier are major open-weight coding announcement 0.866667, alpha release 0.791667, research replacement 0.841667. `rank.mjs` uses title keyword proxies and URL novelty. | Release bodies, replacement status and prerelease versions do not reduce routine noise. | Configurable weights and bounded penalties, with exemptions for substantive security/performance changes. Persist explanations. |
| P0 | `feed.mjs` uses `updated` as a fallback for publication. `cluster.mjs` compares generic title overlap. | Revision clocks can appear fresh and different numbered papers can be merged by similar titles. | Preserve original/modified/discovery times and stable paper/release identifiers. Explain grouping. |
| P0 | The blocked-source check in digest.mjs ran before discovery-only handling. | Aggregator redirect hosts were rejected before their noncitable evidence could reach event grouping. | Preserve discovery-only grouping evidence while excluding it from citations, confidence and source-reliability signals. |
| P1 | Endpoint definitions live in `harvest.mjs`, trust tiers and release repositories in `input/sources.json`. | No inspectable unified collection registry. Health lacks response status and last attempted time. | Configurable registry, explicit enabled/disabled coverage, endpoint verification report and public health page. |
| P1 | `digest.mjs` caps each publisher at five events across all beats. It discards rejected candidates without reasons. | A busy publisher's routine entries can fill slots before a significant event. No coverage trace survives selection. | Rank noise down and record rejection stages, grouping and quota decisions for coverage auditing. |
| P2 | `intelligence.mjs` model table includes only currently fresh reviewed briefs. The archive preserves briefs but Model Radar has no persistent structured catalogue or estimator. | Model reference information ages out with news eligibility. | Persistent sourced catalogue with explicit unknown values and an assumption-driven memory estimator. |

## Existing protections to preserve

Publication gates reject stale harvests, too little source coverage, duplicate URLs, bad IDs and missing current news. Candidate writes are atomic. Saved editions, daily digests, Wire snapshots and permanent links are retained. Tests cover retries, body limits, failed feeds, dates, source attribution, ranking, archives and agent feeds. News selection uses no paid APIs or LLM calls. Analytics opt-out and presence isolation remain applicable.

## Source-to-page trace

The saved 2 December Mistral feed item titled “GLM-5.4 is now available on Mistral Cloud, on day zero.” is present in `generated/candidates/2026-12-02.json`. Harvest parses its publisher date and source URL. `digest.mjs` applies relevance and freshness gates, `classifyBeat`, `clusterItems`, `scoreCluster`, beat quotas and publisher caps. It stores its attributed excerpt and URLs in the dated digest. `buildIntelligence` maps it into Models and `buildAgentFeeds` exports the same reading data. The decimal-sentence extraction regression was repaired in `5657d48`; this audit preserves that regression case.

## Baseline and evidence scope

The pre-upgrade suite has 224 tests and 24 newsroom cases. Historical scheduled output was fetched before implementation. Ranking comparisons above are reproducible synthetic examples, not independent judgments about the significance of actual products. Endpoint verification must report actual HTTP/parser results. Unsupported sources stay explicitly disabled instead of being represented as monitored.
