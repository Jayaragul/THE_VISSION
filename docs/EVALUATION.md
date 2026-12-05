# Evaluation and measured results

Baseline `51e75ff` passed 224 unit/integration tests and 24 newsroom cases. The engineering upgrade adds deterministic fixtures in `tests/intelligence/` for conditional requests, due-time skipping, rate limits, failure isolation, bounded concurrency, distinct release/paper/model identities, major announcements versus routine releases, security exceptions, revision dates, missing specifications, MoE memory and coverage diagnostics.

Run from the repository root with Node 24 or newer.

```sh
node --test
node tools/evaluate.mjs
node tools/evaluate-intelligence.mjs
node tools/verify-sources.mjs
node tools/check-publication.mjs --mode digest
node tools/build.mjs
node tools/check-site.mjs
node tools/check-feeds.mjs
node tools/retention.mjs --check
node tools/report-intelligence.mjs
```

The expanded test run passed 239/239 tests. Newsroom cases passed 24/24. Endpoint validation accepted 68/69 attempted endpoints with their configured parser. The ROCm blog URL returned HTTP 404 and was disabled. The ROCm GitHub release feed passed. An actual collection completed with 68/68 enabled sources responding, 1,307 unique candidates and 60 selected events, with 27 within 24 hours and 25 publisher groups. These are recorded run observations and will change over time.

Ranking Precision@3 and NDCG@5 use explicit fixture labels, with the baseline scores retained in the dataset. Further broadening the labeled historical corpus is required before interpreting the metrics as general ranking accuracy. The 24-case newsroom suite separately covers relevance, availability labels, timestamps, clustering and regression behavior.

`generated/intelligence-metrics.json` measures configured-source availability, HTTP attempts, collection duration, duplicate removal, selected-event counts, known model specification fields and generated page bytes. Publication-to-discovery latency uses observed timestamps and only recent non-replacement samples. Older newly discovered records do not become breaking news. Cache eviction limits discovery-time continuity.

Unknown total-universe coverage, automatic claim-accuracy rates and browser load times are null. Model-card completeness measures known fields rather than filling unknowns. Frontend bytes are uncompressed file sizes, not Core Web Vitals. Claim correctness and factual benchmark comparisons still require source review. Source HTTP success alone never establishes content truth.

A second live collection returned 39 HTTP 304 responses. One Google News discovery query returned 429, retained cached items, remained visibly failing and did not prevent publication. The run took 8,095 ms with 71 HTTP attempts including retries. Generated homepage size was 47,907 bytes and calculator page 10,127 bytes before compression. The 10-year storage projection was 898.7 MB against the configured 1,024 MB ceiling; this planning estimate is sensitive to archive growth. Browser access to the local preview timed out. The calculator form submission path is tested with DOM fixtures, while actual browser load time remains unmeasured.

The deployed browser calculator was verified with a 7B Q4 input (5.59 GiB known subtotal) and 1,100B Q4 input (565.45 GiB known subtotal, exceeding selected GPU and system memory). The live Source health page displayed actual 304 responses and the rate-limited discovery source. Hosted Verify and Digest runs passed. The hosted cold-cache collection responded from 68/68 enabled sources and passed the publication gate with 60 selected events. A regression also recovers first-discovery times from retained snapshots after cache loss.

The second hosted Digest run restored collector-main-47498692374-1 and made zero external collection requests because all sources were within their due intervals. It passed publication and retained 68/68 source availability. The final regressions also validate endpoint cache invalidation and noncitable discovery evidence.
