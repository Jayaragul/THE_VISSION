# Intelligence architecture

The news system retains the existing Node static-site stack. No news database migration, dependency installation, subscription or paid API is required. The visitor-presence Worker/D1 service is independent and unchanged by this upgrade.

```mermaid
flowchart TD
  Registry[input/collection.json source registry] --> Collector[Bounded incremental collector]
  Cache[Actions cache: validators, normalized items, due times] <--> Collector
  Collector --> Candidates[UTC dated candidate working files]
  Collector --> Health[Source health and observed HTTP state]
  Candidates --> Gates[Relevance, source and publication-time gates]
  Gates --> Cluster[Canonical URL, paper ID, model/version-aware events]
  Cluster --> Rank[Configurable signals and explained penalties]
  Rank --> Digest[Persisted dated digest and selection trace]
  Review[Separately reviewed technical briefs] --> Build[Deterministic static build]
  Digest --> Build
  Health --> Build
  Models[Persistent sourced model catalogue] --> Build
  Repos[Daily GitHub metadata and star observations] --> Build
  Build --> Pages[GitHub Pages HTML, JSON Feed, RSS, archives]
  Pages --> Readers[Humans and AI agents]
  Digest --> Coverage[Coverage audit and ranking evaluation]
```

## Contracts and storage

`generated/candidates/<date>.json` is temporary working material, with seven-day retention. Dated digests, Wire snapshots and historical edition identities remain permanent. The same day's digest may refresh, as before. The structured digest schema adds optional `eventId`, `ranking`, `timestamps` and `research` fields. Older records remain valid and readable. Agent feeds retain their existing stable IDs and add optional metadata inside `_vission`.

The collector cache is normalized JSON under ignored `.scratch/collector-cache`. Actions restores the most recent shared publisher cache. Both publishers use the existing `publish` concurrency group and check main before pushing. Losing the cache causes a full fetch. The collector recovers earlier first-discovery observations from retained candidate snapshots when available. Older cache-only observations can still be lost. Persisted dated snapshots remain available. Canonical URL provenance includes all collecting source IDs.

An event ID hashes the representative source URL. It is stable while that representative stays fixed. A later stronger source can change the representative and event ID. Existing agent IDs retain their URL-based semantics. Semantic entity resolution across arbitrary papers, model cards and repositories remains incomplete. Explicit paper IDs, model versions and release URLs prevent demonstrated false merges. Grouping records disclose the configured method and thresholds.

## Time semantics

Publication, source modification, first observed discovery, source validation and last attempted/successful fetch have distinct fields. Unknown event dates remain null. arXiv replacements and cross-listings carry explicit statuses. RSS replacement listings without an original publication date retain an announcement clock and show the original date as unavailable. New fetches never rewrite a known original publication timestamp.

## Runtime boundaries

Page visits read generated content. Only the existing presence and analytics integrations make runtime service calls. The hardware calculator runs locally in the browser. All news collection occurs in CLI/Actions. Research enrichment and model specifications use supplied data or reviewed inputs. Missing methods, evaluations and prices remain unknown.
