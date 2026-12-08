# Operations

## Collection and publication

The Digest workflow targets minutes 17 and 47 each hour. Frontier/publication feeds target 30 minutes, release/discovery feeds 60 minutes and research feeds 180 minutes. GitHub scheduling is best effort and can run late. `pollMinutes` in `input/collection.json` controls per-source due times. `generated/feed-health.json` records observed attempts and successful checks. A deferred source keeps its previous attempt time.

```sh
node tools/harvest.mjs
node tools/repositories.mjs
node tools/digest.mjs
node tools/check-publication.mjs --mode digest
node tools/build.mjs
node tools/audit-coverage.mjs
node tools/report-intelligence.mjs
node tools/check-site.mjs
node tools/check-feeds.mjs
```

Wire remains a six-hour fallback and now also builds the digest from its collection. Both workflows share publisher serialization and collection cache state. Successful validated output is committed to main and deployed through the existing GitHub Pages configuration. Verify runs unit tests, newsroom/ranking evaluations, archive checks, a rebuild comparison and backup recovery. New pages are `health.html`, `hardware.html`, `inference.html`, `robotics.html`, `science.html` and `security.html`.

## Fault recovery

The archive validator exits naturally with `process.exitCode` so Linux pipes can drain all diagnostics before completion. Its archive test reads the structured `--report` result rather than relying on a console summary. A regression test sends more than 64 KiB through a deliberately slow pipe and checks complete output and exit status for both passing and failing input. Keep this test in the shared suite used by Verify, Digest and Wire; forcing an exit after bulk logging can intermittently block publication even when archive data is valid.

A timeout covers headers and body. Response size is capped at 8 MiB. Requests retry transient errors with bounded exponential delay. Short Retry-After values are honored. Longer rate-limit waits are persisted for later runs. Permanent HTTP failures do not retry immediately. Concurrency is six sources. Failed sources retain cached items for at most 24 hours, remain marked failing and do not count as successful responses. An empty successful feed is distinct from an error. Publication gates still require fresh selected content and sufficient healthy sources.

Inspect `health.html`, `generated/feed-health.json`, `generated/source-verification.json` and Actions logs. Warning logs flag a candidate-count collapse below half the preceding same-day collection or a duplicate ratio above 60%. Existing health/publisher failure reporting remains configured. A stale cached candidate pool cannot pass the fresh-publication gate. Source failures may still leave a useful partial edition if coverage thresholds pass.

```sh
node tools/audit-coverage.mjs --url https://publisher.example/an-article
node tools/verify-sources.mjs
node tools/harvest.mjs --force
```

The audit reports whether the source was unregistered/disabled, collection failed, an item missed classification, an item was grouped, a quota excluded it or it was outside the current feed window. It cannot determine the importance of a URL absent from the collected corpus. `--force` bypasses source due times for diagnosis. Avoid using it in the recurring workflow. Disable a genuinely broken endpoint in the registry with a dated reason after checking the verification report.

## Cost and retention

There are no new paid APIs, databases, model calls or subscriptions. GitHub metadata uses the public API once per day for each of 19 configured repositories, with conditional requests and two concurrent requests. Rate limits can leave metadata stale and are displayed as errors. Real dated observations support star growth only after two observations exist.

Half-hour Actions targets can schedule 48 Digest runs daily, plus four fallback Wire runs. Each run retains the full existing tests and static build, so runner usage increases compared with 12 Digest runs daily. Registry intervals and validators reduce HTTP work. The source cache and current coverage trace add bounded working storage. Repository daily star observations add small permanent records. Monitor `node tools/retention.mjs --check` as archives grow. Hosting/provider quotas and billing depend on the owner's account and are not inferred here.

No news database migration is needed. Optional fields preserve old digest/schema compatibility. Keep historical editions and permanent URLs. Source configuration changes do not require clearing all cache entries. A missing cache safely performs full requests. The existing backup restore command continues to validate historical recovery.

## Remaining functionality

OpenReview venue ingestion, dedicated xAI/Physical Intelligence feeds, unrestricted Reuters collection, advisory API ingestion and automatic new-repository discovery remain unconfigured. Their registry entries disclose coverage gaps. Benchmark/pricing trackers, personalization and career feeds remain future enhancements. Research methods/results/limitations and missing model/API/pricing specifications are explicit unknowns until reliable extraction or review exists. No LLM enrichment was introduced. Hardware estimates depend on architecture inputs and format/runtime assumptions and do not predict throughput. The main license remains source-available/noncommercial as defined in LICENSE.

## Rollout verification

The initial live run passed with 68 healthy endpoints. A subsequent conditional run passed with 67 healthy endpoints and one rate-limited Google News discovery query. Its cached items were retained with failure state. These observations are in generated/publication/digest.json and generated/intelligence-metrics.json. The local browser could not connect to the preview, so no local visual or Core Web Vitals pass is claimed.
