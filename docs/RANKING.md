# Ranking and event selection

`input/ranking.json` configures normalized weights and penalties. The inherited weights are developer relevance 0.25, technical significance 0.25, recency 0.20, source quality 0.15, novelty 0.10 and publisher interest 0.05. They sum to one and are validated on load. These keyword, date and source proxies do not establish scientific importance or truth. Publisher interest measures source diversity, not social engagement.

The score is the weighted sum minus explicit noise penalties, clamped to 0–1. Routine prereleases subtract 0.30, maintenance versions 0.12, paper replacements 0.18, cross-listings 0.20 and unconfirmed-report wording 0.25. Security patches, breaking API changes, quantified speed improvements and support for new architectures can bypass routine-release penalties. Full CVE identifiers receive technical and urgency signals. A revision is not automatically worthless. Its supplied content can establish a meaningful engineering change.

The existing freshness, relevance, beat quotas and publisher-diversity caps still apply. The homepage additionally excludes routine prereleases, rumors and unsubstantiated revision/cross-listing entries from featured slots. It keeps fewer stories when insufficient suitable candidates exist. Raw Wire remains independently attributed and carries its existing limitations. GitHub Radar groups selected releases by project while the underlying releases remain separate events.

Each selected digest event stores weights, signal values, penalties and the clustering rule. Cards expose a compact selection explanation. `generated/coverage/latest.json` records relevance exclusions, date ineligibility, classification failures, missing citable sources, related-source promotion and publisher/beat quota exclusions. These explain decisions. A maintainer still needs labeled examples to decide whether a rejected story was incorrectly ranked.

## Reproducible before and after

`tests/intelligence/ranking-fixtures.json` stores scores obtained by executing the ranker from baseline commit `51e75ff`. The upgraded evaluator uses the same eight hand-labeled synthetic examples, dates and source assumptions. `generated/intelligence-evaluation.json` contains every before/after score, order and penalty.

| Metric | Baseline | Upgrade |
| --- | --- | --- |
| Precision@3 for relevance ≥2 | 0 | 1 |
| NDCG@5 | 0.459050 | 0.972628 |

Before, a rumor, cross-listing and revision occupied the first three slots. After, the security fix, major model release and new paper occupy them. The test set is small and deliberately targets regressions. It does not measure coverage of all real news or independently validate the stories' claims.
