# News quality controls

## Current publication gates

The automatic homepage chooses from the current ranked data. It has no permanent
product pin and remains populated without newly written technical briefs. When a
story from the last 24 hours is within 0.10 of the highest score, it can replace
an older lead. Raw paper listings and version-only repository releases do not
displace a current product announcement as the main story. Funding headlines
remain funding even when they mention agents or coding tools.

The Digest currently admits news from 72 hours; Wire uses 48 hours. arXiv's
`replace` and `replace-cross` announcements are labeled as updated preprints,
and cross-listings as research listings. Their feed announcement dates are not
represented as proof of a new paper publication. JSON Feed carries the date kind.
Tracked repository versions remain separate events, and URL deduplication keeps
case-sensitive paths and meaningful query parameters.

`input/publication.json` defines the live publication gates: a collection no more
than 60 minutes old, at least five successful endpoints and 50% source success,
at least two publisher groups, and at least one selected item from the last 24
hours. Digest IDs, ranking ranges, source URLs, publication dates and collection
clocks must be consistent. Empty or invalid selections cannot overwrite the last
successful deployed site. A single failed endpoint can degrade coverage without
blocking a healthy publication, and remains visible in source-health reports.

Digest and Wire run their own gates after collection. Reports are saved at
`generated/publication/digest.json` and `wire.json`, summarized in GitHub Actions,
and retained as workflow artifacts for 14 days. Offline unit tests simulate the
next day, missing reviewed briefs, stale collections, future news, source loss,
unrelated word fragments and separate repository versions. These checks establish
pipeline behavior, not independent verification of publishers' claims.

The source-reviewed technical briefs in `input/technical-briefings.json` still
require editorial review. Automatic ranking does not create replacement technical
analyses, guarantee complete coverage, or measure actual social popularity.

## Earlier controls and historical context

The scheduled digest is an aggregator, not a fact-checker. Public labels describe source coverage rather than certifying truth. The legacy JSON value `confidence: "confirmed"` is retained for compatibility but renders as multiple-publisher coverage, explicitly not fact-checked.

`tools/lib/news-quality.mjs` provides the 48-hour admission window, topic hygiene, parent-publisher grouping and Anthropic newsroom parser. `tools/digest.mjs` uses the harvest timestamp, applies topic caps and limits each publisher group to five items. The wire also rejects stale, future and recognizable non-news items. These controls are heuristics and do not establish the truth of a publisher's claims.

The feed parser preserves publisher category labels. Items marked sponsored, advertorial, paid content or partner content are excluded from the digest and Wire. The 23 October 2026 candidate snapshot predates this parser change, so four confirmed sponsored MIT Technology Review URLs are also excluded by exact URL. Every arXiv category counts toward one publisher cap of five Wire headlines. Wire rows label company posts as self-reported, arXiv papers as preprints, and Microsoft posts hosted by Hugging Face as joint company blogs. Link and headline checks establish attribution, not the accuracy of claims or research results.

The front page now presents a lead story, up to three secondary stories and topic desks. `tools/lib/excerpt.mjs` selects one complete sentence from the primary publisher's feed description using headline-word overlap. It does not paraphrase, combine sentences or fill missing text. Excerpts are capped at 25 words, attributed, and omitted when a feed is incomplete or promotional. These are publisher claims, not site fact checks. Up to four current digest illustrations are generated locally from the existing cover-art motifs; historical stories display their original, unchanged covers in a clearly dated archive section. Neither kind of art depicts a photographed event.

`input/reviewed-leads.json` is a separate, versioned list of source-read additions. Each needs a title, source URL, publication date, review timestamp, beat and contextual note. These additions are not automatically written by the scheduled pipeline. They expire after the same news window and appear in a short homepage briefing only while fresh. Known day-only publication dates are normalized to midnight UTC for ordering, not treated as precise publication times. Preserve uncertainty, availability limits and the historical scope of research findings in the notes.

Anthropic's dated newsroom is collected directly because no first-party RSS source was available in the original feed list. If its dated-row format stops matching, the collector reports a failure instead of inventing dates. METR's official RSS feed adds independent safety-research coverage. Search redirects remain discovery leads and cannot supply publishable source URLs.

Tests: `node --test`. Rebuild: `node tools/harvest.mjs`, `node tools/digest.mjs`, `node tools/build.mjs`. Do not hand-edit generated HTML. Archived authored edition data is not rewritten by these controls, and its historical claims are not certified by a successful schema check.
