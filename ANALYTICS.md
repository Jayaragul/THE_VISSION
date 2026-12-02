# Google Analytics setup

The site supports one GA4 web stream. Its public Measurement ID belongs in
`input/site.json` under `analytics.measurementId`. An empty ID disables the
integration completely. Never put an API secret, password or service-account
credential there. Malformed IDs fail the build.

## Account setup

1. In Google Analytics, select or create a property for THE VISSION. Use the
   Asia/Kolkata reporting timezone if you want reporting days in Indian time.
2. Open Admin → Data streams → Add stream → Web.
3. Use `https://jayaragul.github.io/THE_VISSION/` and name it THE VISSION.
4. Disable Enhanced measurement for this stream. Our integration sends the
   normal page view on arrival. Disabling extra automatic measurements avoids
   collecting search terms, outbound clicks and form interactions.
5. Copy the Measurement ID beginning with `G-` into the site configuration.
   Use a stream dedicated to Vission: GA4 also receives the configured page path
   so this GitHub Pages project can be distinguished from other projects.
6. Build, test and publish. On the live site, browse a page, then open
   Reports → Realtime in Google Analytics. Other reports may take longer.

## Collection behavior

- Only the configured production origin and project path load the tag.
- Analytics starts automatically without an initial permission panel.
- Analytics preferences at the bottom of every page opens on/off controls.
  An explicit opt-out disables the tag, removes
  project analytics cookies and reloads the page to unload its listeners.
- The decision expires after 180 days. Analytics cookies are host-only, scoped
  to the project path, use the `vission` prefix and expire after 90 days.
- Global Privacy Control and Do Not Track keep analytics disabled.
- The tag receives page paths without query strings or fragments and a
  similarly stripped referrer. Google signals and advertising personalization
  are disabled in the tag configuration. Keep advertising and additional
  tracking features disabled in the property and stream settings too.
- Update `privacy.html` through the builder, never by editing generated HTML.

## What the dashboard measures

Realtime shows recent measured browser activity, not an exact headcount. It
excludes visitors who decline, blockers that prevent the tag, and clients that
do not execute JavaScript. RSS/JSON readers and most AI agents are not included.
Analytics starts after installation; it cannot recover previous visitor counts.
The dashboard stays private to users granted access in Google Analytics.

Test a visit on the production site, since localhost is deliberately excluded.
If no data appears, verify the ID, opt-out choice, browser privacy signals and
requests to `googletagmanager.com` / Google Analytics in the browser network tab.

Official references:
- https://support.google.com/analytics/answer/9304153
- https://developers.google.com/analytics/devguides/collection/ga4/reference/config

## Public active count

The header shows browser sessions active within the last 90 seconds. Visible pages
refresh every 30 seconds. This independent counter stores only a random temporary
session identifier and heartbeat time. It does not expose Google Analytics credentials.
Privacy signals and the analytics opt-out suppress heartbeats while allowing a read of
the aggregate number. Failures display “Live count unavailable”, never a fabricated zero.
The counter is approximate and can include automated JavaScript clients.

The Worker, schema, migration, and SQL tests are preserved under services/presence/.
Its separate Sites deployment uses a managed D1 database. Deployment identity is in that
service’s .openai/hosting.json. Source changes require rebuilding and publishing that
service separately from GitHub Pages.

The four-hour live-health workflow also checks the public counter's response and
timestamp. A counter outage does not prevent the static news pages from loading.

## Reader discovery signals

When analytics is enabled, the site records successful native-share handoffs and
clipboard copies as `share`, and feed-guide/RSS/JSON link clicks as
`feed_follow_click`. These are interaction signals, not verified posts or
subscriptions. They respect analytics opt-outs and browser privacy signals.
