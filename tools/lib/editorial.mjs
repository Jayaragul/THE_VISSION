// Topic describes the subject. Event type describes what happened. These rules
// require phrases or source context rather than treating every shared word as intent.
export function releaseType(item) {
  if (item.sourceKind !== 'release') return null;
  let path=item.url || '';
  try { path=decodeURIComponent(path); } catch { /* Some feeds carry literal percent signs. */ }
  const text = path+' '+(item.title || '');
  if (/\b(?:trunk|viable|nightly|canary|internal)[/ .:-]|\b(?:main|master)\/[a-f0-9]{7,}|\bdev\d+\b/i.test(text)) return 'internal_build';
  if (/\b(?:alpha|beta|rc|pre|preview)[.-]?\d*\b|\d(?:a|b|rc)\d+\b/i.test(text)) return 'prerelease';
  if (/(?:\/tag\/|\b)b\d+\b/i.test(text)) return 'maintenance_release';
  const version = /(?:\/tag\/|^|\s)v?(\d+)\.(\d+)\.(\d+)(?:\b|$)/i.exec(item.url || '') || /\bv?(\d+)\.(\d+)\.(\d+)\b/i.exec(item.title || '');
  if (!version) return 'release';
  if (Number(version[1])>0 && version[2]==='0' && version[3]==='0') return 'major_release';
  return version[3]==='0' ? 'feature_release' : 'maintenance_release';
}

export function contextualTopic(item) {
  const title = String(item.title || '');
  const summary = String(item.summary || '').replace(/<[^>]+>/g,' ');
  const text = title+' '+summary;
  const rules = [
    ['policy', /\b(?:privacy|personal data|data licens\w*|terms of service|copyright|legislation|regulat\w*|lawmakers?|court|lawsuit|elections?|midterms|congressional investigation|congressional hearing|SEC filing|antitrust)\b|\blicen[cs](?:e[sd]?|ing)\b.{0,45}\b(?:your|user|customer)\b.{0,25}\bdata\b|\b(?:human agent|real person)\b.{0,60}\b(?:202\d|must|law|demand)\b|\b(?:California|state)\b.{0,90}\b(?:demand|must|law|202\d)\b/i],
    ['security', /\b(?:jailbreak\w*|vulnerabilit\w*|exploits?|CVE-\d{4}-\d+|prompt.injection|security (?:patch|fix|advisory)|remote code execution)\b/i],
    ['robotics', /\b(?:physical AI|robotics|robots?|embodied AI|robot learning)\b/i],
    ['inference', /\b(?:throughput|prefill|KV.cache|speculative decoding|tokens per second|inference (?:engine|runtime|serving|optimization)|serving (?:engine|runtime))\b/i],
    ['research', /\b(?:pretraining loss|scaling laws?|interpretability|research (?:paper|study|method)|evaluation dataset)\b/i],
    ['agents', /\b(?:Model Context Protocol|agent orchestration|agent harness|coding agents?|agent SDK)\b/i],
  ];
  for (const [topic,pattern] of rules) {
    const evidence = pattern.exec(title)?.[0];
    if (evidence) return {topic,evidence};
  }
  // Longer summaries may disambiguate privacy and security, but cannot turn an
  // unrelated headline into a technical release merely by mentioning inference.
  for (const [topic,pattern] of rules.slice(0,2)) {
    const evidence = pattern.exec(text)?.[0];
    if (evidence) return {topic,evidence};
  }
  return null;
}

export function editorialDecision(item, topic = item.beat) {
  const title = String(item.title || '');
  const text = title+' '+String(item.summary || '').replace(/<[^>]+>/g,' ');
  const release = releaseType(item);
  const matches = [];
  const record = (pattern,label) => {
    const value = pattern.exec(text)?.[0];
    if (value) matches.push({signal:label,evidence:value});
    return !!value;
  };
  const security = record(/\b(?:CVE-\d{4}-\d+|security (?:fix|patch)|remote code execution)\b/i,'security change');
  const capability = record(/\b(?:breaking (?:API|change)|adds? support for|new architecture|\d+(?:\.\d+)?[x×] (?:throughput|faster|speed)|\d+(?:\.\d+)?% (?:faster|throughput))\b/i,'engineering capability');
  let eventType = release || 'report';
  const model = /\b(?:models?|weights?|(?:Qwen|Gemma|MedGemma|GPT|Claude|Gemini|Llama|DeepSeek)[ -]?\d)/i.test(title);
  if (!release && ['models','robotics','science'].includes(topic) && model && record(/\b(?:introducing|welcome|launch\w*|releas\w*|unveil\w*|available|open.weights?)\b/i,'model announcement')) eventType='model_release';
  if (!release && ['agents','devtools','inference'].includes(topic) && record(/\b(?:launches|released|introducing|ships|adds support for)\b/i,'developer capability')) eventType='capability_update';
  if (security) eventType='security_fix';
  else if (!release && capability) eventType='capability_update';
  else if (item.sourceKind==='paper' || (topic==='research' && (item.sourceTopic==='research' || /\b(?:paper|preprint|pretraining loss|scaling laws?|interpretability|research method)\b|\bnew\b.{0,50}\b(?:benchmark|research)\b/i.test(text)))) eventType=item.announcementType?.startsWith('replace')?'paper_revision':'research_contribution';
  if (topic==='policy') eventType='policy_development';
  const roundup = /^(?:the download:|daily (?:AI )?(?:briefing|roundup)|weekly (?:AI )?(?:roundup|digest))|\b(?:newsletter|daily roundup|weekday newsletter|daily dose of what)/i.test(text);
  const rumor = /\b(?:rumou?r\w*|unconfirmed|reportedly|speculation)\b/i.test(title);
  const internal = release==='internal_build';
  const routine = (release==='prerelease' || release==='maintenance_release') && !security && !capability;
  const eligible = !internal && !roundup && !rumor && !routine;
  const reason = internal?'internal build':roundup?'multi-story newsletter':rumor?'unconfirmed report':routine?'routine release without a stated capability change':'eligible attributed event';
  if (release) matches.push({signal:'release channel',evidence:release});
  const context = contextualTopic(item);
  if (context) matches.push({signal:'topic context',evidence:context.evidence});
  const technical = ['models','research','agents','devtools','inference','robotics','science','security','infrastructure','compute'].includes(topic);
  return {topic,eventType,eligible,leadEligible:eligible && technical,reason,evidence:matches,
    technicalPriority:technical && ['model_release','major_release','capability_update','security_fix','research_contribution'].includes(eventType)};
}
