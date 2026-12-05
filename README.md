# THE VISSION

**AI news for engineers: model releases, agent tools, research and compute, with sources you can inspect.**

[Read the live briefing](https://jayaragul.github.io/THE_VISSION/) · [Models](https://jayaragul.github.io/THE_VISSION/models.html) · [GitHub Radar](https://jayaragul.github.io/THE_VISSION/github.html) · [Archives](https://jayaragul.github.io/THE_VISSION/archive.html) · [RSS and agent feeds](https://jayaragul.github.io/THE_VISSION/feeds.html)

[![Verify](https://github.com/Jayaragul/THE_VISSION/actions/workflows/verify.yml/badge.svg)](https://github.com/Jayaragul/THE_VISSION/actions/workflows/verify.yml)
[![Digest](https://github.com/Jayaragul/THE_VISSION/actions/workflows/digest.yml/badge.svg)](https://github.com/Jayaragul/THE_VISSION/actions/workflows/digest.yml)
[![Search discovery](https://github.com/Jayaragul/THE_VISSION/actions/workflows/discovery.yml/badge.svg)](https://github.com/Jayaragul/THE_VISSION/actions/workflows/discovery.yml)

[![THE VISSION: AI news for engineers](assets/img/social-card.png)](https://jayaragul.github.io/THE_VISSION/)

## What you can use today

- **A builder-focused briefing:** automatically collected publisher headlines, ranked by developer relevance, technical significance, recency and source quality.
- **Dedicated desks:** Models, Research, Agents, Dev Tools and Compute, plus releases from selected AI repositories in GitHub Radar.
- **Source-reviewed technical briefs:** specifications, availability labels, practical context and limitations. These are maintained separately through editorial review.
- **A searchable record:** monthly archives, yearly search indexes and the original saved JSON. Daily Digest and Wire records keep the last saved refresh for that date.
- **Feeds for your tools:** RSS, JSON Feed, stable item IDs and a discovery manifest for agents and automations. No feed API key or account is required.

The current production collector and ranker use deterministic rules with no LLM in the runtime pipeline. Collection is not independent fact-checking. Publisher claims, preprints, revised papers, announcements and previews keep their source context. Read [the selection methodology](https://jayaragul.github.io/THE_VISSION/methodology.html).

If Vission is useful, star the repository to save it and follow development. A missed announcement or wrong category is useful feedback: [report it with a source link](https://github.com/Jayaragul/THE_VISSION/issues/new).

## Use the feed in an agent or script

```js
const feed = await fetch(
  'https://jayaragul.github.io/THE_VISSION/feed.json'
).then(response => response.json());

console.log(feed.items.slice(0, 5).map(item => ({
  id: item.id,
  title: item.title,
  source: item.external_url,
  context: item._vission,
})));
```

| Resource | Purpose |
| --- | --- |
| [feed.json](https://jayaragul.github.io/THE_VISSION/feed.json) | Current briefing as JSON Feed 1.1 |
| [rss.xml](https://jayaragul.github.io/THE_VISSION/rss.xml) | Current briefing for feed readers |
| [feeds/index.json](https://jayaragul.github.io/THE_VISSION/feeds/index.json) | Feed URLs, independent update clocks and monthly history |
| [llms.txt](https://jayaragul.github.io/THE_VISSION/llms.txt) | Agent reading instructions and claim limitations |
| [Feed schema](https://jayaragul.github.io/THE_VISSION/schema/news-feed.schema.json) | Machine-readable contract |

## Run locally

Use **Node.js 24+**. The core collector, builder and preview server use Node built-ins; no `npm install` is needed for them. CI checks the current and previous Node LTS releases.

```sh
git clone --depth 1 https://github.com/Jayaragul/THE_VISSION.git
cd THE_VISSION
node tools/harvest.mjs
node tools/digest.mjs
node tools/build.mjs
node tools/serve.mjs
```

Open `http://localhost:4173`. The Digest command is required to rank the newly collected items. Local previews are excluded from production analytics and the live-session count.

## How publication works

```text
Public feeds and selected repository releases
                 |
          harvest.mjs
                 |
       dated candidate JSON
                 |
      filter, cluster and rank
                 |
          Digest + Wire       source-reviewed technical briefs
                 |                         |
                 +---------- build.mjs ----+
                                  |
                  static pages, feeds and archives
                                  |
                            GitHub Pages
```

The Digest workflow targets every thirty minutes with per-source intervals and conditional HTTP requests. Wire has its own six-hour workflow and is also refreshed by Digest collection. GitHub scheduling and upstream sources can be delayed.

Tests, newsroom evals, feed/page checks and publication quality gates run before a scheduled update is pushed. A stale collection, widespread source failure, empty selection or inconsistent dates blocks that publication. One failed endpoint can remain a visible warning while healthy sources keep publishing. See [NEWS-QUALITY.md](NEWS-QUALITY.md) and the latest [Digest quality report](https://jayaragul.github.io/THE_VISSION/generated/publication/digest.json).

## Development checks

```sh
node --test
node tools/evaluate.mjs
node tools/build.mjs
node tools/check-site.mjs
node tools/check-feeds.mjs
node tools/retention.mjs --check
```

After a fresh collection and Digest build, run:

```sh
node tools/check-publication.mjs --mode digest
node tools/check-publication.mjs --mode wire
```

Edit source files in `tools/`, `assets/`, `input/` and `schema/`, then rebuild. Reading-page HTML is generated. Owner verification files at the repository root are copied verbatim and must remain unchanged.

## Automatic discovery

Google Search Console has the project sitemap at [sitemap.xml](https://jayaragul.github.io/THE_VISSION/sitemap.xml). Search engines determine when pages are crawled, indexed and ranked.

The Search discovery workflow checks the project's sitemap every six hours and sends new or changed URLs to participating IndexNow engines. It compares content fingerprints so a collection-clock change alone does not trigger another submission. Ownership is verified through the project's deployed key file, with bounded retries for a newly published key. A notification receipt is not proof of indexing, visitors or stars.

- `input/discovery.json`: IndexNow configuration.
- `node tools/notify-search.mjs --dry-run`: inspect the number of changed pages without sending anything.
- `.github/workflows/discovery.yml`: hosted notifications, cached state and report artifacts.

## Contribute

The most useful contributions help a reader make a better engineering decision:

- Report an important missed announcement with its primary source URL.
- Add a reliable source or tracked repository release feed.
- Improve classification, event grouping or freshness checks with a regression case.
- Review technical specifications and availability labels against the linked source.
- Improve accessibility, navigation or reading performance.

Start with [CONTRIBUTING.md](CONTRIBUTING.md). Source-reviewed brief input is in `input/technical-briefings.json`; newsroom eval cases are in `evals/newsroom-cases.json`.

## Operations and permitted deployments

[RELIABILITY.md](RELIABILITY.md) covers backups, restore checks, freshness monitoring and capacity projections. [ANALYTICS.md](ANALYTICS.md) describes default analytics, opt-out controls and the approximate public active-session counter. The counter is a separate service under `services/presence/`; it is not required to collect news or build the static site.

Before deploying a permitted copy, review [LICENSE](LICENSE). Set your own `baseUrl` and repository URL in `input/site.json`; clear the original analytics Measurement ID and presence endpoint, and replace owner verification files and the IndexNow key with your own. Enable GitHub Actions and configure Pages for `main` at the repository root when ready.

The source is available under the repository's **non-commercial software terms**. Content has separate terms in [LICENSE](LICENSE). This project does not change those terms by describing a deployment example.

The 18 historical AI-written editions remain archived. Their former model-dependent workflow lives on the separate [editorial-ai branch](https://github.com/Jayaragul/THE_VISSION/tree/editorial-ai). The current main-branch news collection and ranking do not depend on that branch or an LLM API key.

Engineering documentation: [audit](docs/INTELLIGENCE_AUDIT.md), [architecture](docs/ARCHITECTURE.md), [source registry](docs/SOURCE_REGISTRY.md), [ranking](docs/RANKING.md), [evaluation](docs/EVALUATION.md) and [operations](docs/OPERATIONS.md).
