# Verified source registry

The centralized configuration is input/collection.json. Runtime health joins by source ID in generated/feed-health.json. Verification checks HTTP and the configured parser. A valid empty RSS/Atom feed is reachable even when it has no releases. An organization marked disabled is a documented coverage gap.

Verified at 2026-12-05T07:58:39.995Z. 68/69 attempted endpoints passed. 68 endpoints remain enabled.

| ID | Organization | Endpoint / official URL | Method | Categories | Type / reliability | Minutes | Enabled | Verified HTTP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| source-001 | Anthropic | https://www.anthropic.com/news | dated-html | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-002 | METR | https://metr.org/feed.xml | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-003 | UK AI Security Institute | https://www.aisi.gov.uk/blog | dated-html | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-004 | Mistral AI | https://mistral.ai/news/rss | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-005 | Ai2 | https://allenai.org/rss.xml | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-006 | Hugging Face — daily papers | https://huggingface.co/api/daily_papers | json-api | research | research / primary-or-institutional | 180 | yes | 200 |
| source-007 | TechCrunch | https://techcrunch.com/feed/ | rss-atom | ai | publication / newsroom | 30 | yes | 200 |
| source-008 | The Verge | https://www.theverge.com/rss/index.xml | rss-atom | ai | publication / newsroom | 30 | yes | 200 |
| source-009 | Ars Technica | https://arstechnica.com/feed/ | rss-atom | ai | publication / newsroom | 30 | yes | 200 |
| source-010 | WIRED | https://www.wired.com/feed/rss | rss-atom | ai | publication / newsroom | 30 | yes | 200 |
| source-011 | MIT Technology Review | https://www.technologyreview.com/feed/ | rss-atom | ai | publication / newsroom | 30 | yes | 200 |
| source-012 | IEEE Spectrum — AI | https://spectrum.ieee.org/feeds/topic/artificial-intelligence.rss | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-013 | SCMP — China | https://www.scmp.com/rss/91/feed/ | rss-atom | ai | publication / newsroom | 30 | yes | 200 |
| source-014 | NVIDIA | https://blogs.nvidia.com/feed/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-015 | NVIDIA — Developer | https://developer.nvidia.com/blog/feed/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-016 | NVIDIA — Newsroom | https://nvidianews.nvidia.com/releases.xml | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-017 | Google AI | https://blog.google/technology/ai/rss/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-018 | Google DeepMind | https://deepmind.google/blog/rss.xml | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-019 | OpenAI | https://openai.com/news/rss.xml | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-020 | Hugging Face — blog | https://huggingface.co/blog/feed.xml | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-021 | AWS — News Blog | https://aws.amazon.com/blogs/aws/feed/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-022 | AWS — What’s New | https://aws.amazon.com/about-aws/whats-new/recent/feed/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-023 | Amazon Science | https://www.amazon.science/index.rss | rss-atom | research | publication / primary-or-institutional | 180 | yes | 200 |
| source-024 | AWS — Machine Learning | https://aws.amazon.com/blogs/machine-learning/feed/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-025 | Microsoft | https://blogs.microsoft.com/feed/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-026 | Meta Newsroom | https://about.fb.com/news/feed/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-027 | Meta Engineering | https://engineering.fb.com/feed/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-028 | arXiv — cs.AI | https://rss.arxiv.org/rss/cs.AI | rss-atom | research | research / primary-or-institutional | 180 | yes | 200 |
| source-029 | arXiv — cs.CL | https://rss.arxiv.org/rss/cs.CL | rss-atom | research | research / primary-or-institutional | 180 | yes | 200 |
| source-030 | arXiv — cs.MA | https://rss.arxiv.org/rss/cs.MA | rss-atom | research | research / primary-or-institutional | 180 | yes | 200 |
| source-031 | arXiv — cs.RO | https://rss.arxiv.org/rss/cs.RO | rss-atom | research | research / primary-or-institutional | 180 | yes | 200 |
| source-032 | arXiv — cs.LG | https://rss.arxiv.org/rss/cs.LG | rss-atom | research | research / primary-or-institutional | 180 | yes | 200 |
| source-033 | vLLM — releases | https://github.com/vllm-project/vllm/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-034 | SGLang — releases | https://github.com/sgl-project/sglang/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-035 | llama.cpp — releases | https://github.com/ggml-org/llama.cpp/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-036 | Ollama — releases | https://github.com/ollama/ollama/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-037 | LangChain — releases | https://github.com/langchain-ai/langchain/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-038 | MCP TypeScript SDK — releases | https://github.com/modelcontextprotocol/typescript-sdk/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-039 | Google ADK — releases | https://github.com/google/adk-python/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-040 | OpenAI Codex — releases | https://github.com/openai/codex/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-041 | Claude Code — releases | https://github.com/anthropics/claude-code/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-042 | PyTorch — releases | https://github.com/pytorch/pytorch/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-043 | Transformers — releases | https://github.com/huggingface/transformers/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-044 | Triton — releases | https://github.com/triton-lang/triton/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-045 | JAX — releases | https://github.com/jax-ml/jax/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-046 | OpenAI Agents SDK — releases | https://github.com/openai/openai-agents-python/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-047 | LangGraph — releases | https://github.com/langchain-ai/langgraph/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-048 | LeRobot — releases | https://github.com/huggingface/lerobot/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-049 | Qwen — releases | https://github.com/QwenLM/Qwen3/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-050 | DeepSeek — releases | https://github.com/deepseek-ai/DeepSeek-V3/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| source-051 | ROCm — releases | https://github.com/ROCm/ROCm/releases.atom | rss-atom | engineering | release / primary-or-institutional | 60 | yes | 200 |
| google-news:Gemini AI model Google DeepMind | Google News | https://news.google.com/rss/search?q=when%3A2d%20Gemini%20AI%20model%20Google%20DeepMind&hl=en-US&gl=US&ceid=US:en | rss-atom | ai | discovery / discovery-only | 60 | yes | 200 |
| google-news:(Qwen OR DeepSeek OR "Kimi K" OR GLM OR Zhipu OR "Z.ai" OR MiniMax OR Baidu Ernie) AI model China | Google News | https://news.google.com/rss/search?q=when%3A2d%20(Qwen%20OR%20DeepSeek%20OR%20%22Kimi%20K%22%20OR%20GLM%20OR%20Zhipu%20OR%20%22Z.ai%22%20OR%20MiniMax%20OR%20Baidu%20Ernie)%20AI%20model%20China&hl=en-US&gl=US&ceid=US:en | rss-atom | ai | discovery / discovery-only | 60 | yes | 200 |
| google-news:new AI model preview OR "stealth launch" OR anonymous model OpenRouter leaderboard | Google News | https://news.google.com/rss/search?q=when%3A2d%20new%20AI%20model%20preview%20OR%20%22stealth%20launch%22%20OR%20anonymous%20model%20OpenRouter%20leaderboard&hl=en-US&gl=US&ceid=US:en | rss-atom | ai | discovery / discovery-only | 60 | yes | 200 |
| google-news:legal OR finance OR healthcare AI model fine-tuned enterprise launch | Google News | https://news.google.com/rss/search?q=when%3A2d%20legal%20OR%20finance%20OR%20healthcare%20AI%20model%20fine-tuned%20enterprise%20launch&hl=en-US&gl=US&ceid=US:en | rss-atom | ai | discovery / discovery-only | 60 | yes | 200 |
| google-news:Mistral AI model release | Google News | https://news.google.com/rss/search?q=when%3A2d%20Mistral%20AI%20model%20release&hl=en-US&gl=US&ceid=US:en | rss-atom | ai | discovery / discovery-only | 60 | yes | 200 |
| google-news:Anthropic Claude announcement | Google News | https://news.google.com/rss/search?q=when%3A2d%20Anthropic%20Claude%20announcement&hl=en-US&gl=US&ceid=US:en | rss-atom | ai | discovery / discovery-only | 60 | yes | 200 |
| google-news:(Amazon OR AWS) (Nova OR Bedrock OR Trainium OR Rufus) AI | Google News | https://news.google.com/rss/search?q=when%3A2d%20(Amazon%20OR%20AWS)%20(Nova%20OR%20Bedrock%20OR%20Trainium%20OR%20Rufus)%20AI&hl=en-US&gl=US&ceid=US:en | rss-atom | ai | discovery / discovery-only | 60 | yes | 200 |
| google-news:AI startup funding round raised | Google News | https://news.google.com/rss/search?q=when%3A2d%20AI%20startup%20funding%20round%20raised&hl=en-US&gl=US&ceid=US:en | rss-atom | ai | discovery / discovery-only | 60 | yes | 200 |
| google-news:AI regulation OR "AI Act" OR AI policy government | Google News | https://news.google.com/rss/search?q=when%3A2d%20AI%20regulation%20OR%20%22AI%20Act%22%20OR%20AI%20policy%20government&hl=en-US&gl=US&ceid=US:en | rss-atom | ai | discovery / discovery-only | 60 | yes | 200 |
| source-061 | Microsoft Research | https://www.microsoft.com/en-us/research/feed/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-062 | Google Research | https://research.google/blog/rss/ | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-063 | Google AI Developers | https://developers.googleblog.com/feeds/posts/default | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-064 | AMD ROCm Blog | https://rocm.blogs.amd.com/feed.xml | rss-atom | ai | publication / primary-or-institutional | 30 | no — 2026-12-05T07:58:39.995Z endpoint verification: HTTP 404 | 404 |
| source-065 | Nature Machine Intelligence | https://www.nature.com/natmachintell.rss | rss-atom | research | publication / primary-or-institutional | 180 | yes | 200 |
| source-066 | CISA advisories | https://www.cisa.gov/cybersecurity-advisories/all.xml | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-067 | NIST | https://www.nist.gov/news-events/news/rss.xml | rss-atom | ai | publication / primary-or-institutional | 30 | yes | 200 |
| source-068 | Science | https://www.science.org/rss/news_current.xml | rss-atom | research | publication / primary-or-institutional | 180 | yes | 200 |
| source-069 | bioRxiv neuroscience | https://connect.biorxiv.org/biorxiv_xml.php?subject=neuroscience | rss-atom | research | publication / primary-or-institutional | 180 | yes | 200 |
| coverage-xai | xAI | https://x.ai | unconfigured | ai | coverage-gap / unverified-endpoint | 180 | no — No verified permitted dated endpoint configured | Not attempted |
| coverage-meta-ai | Meta AI | https://ai.meta.com | unconfigured | ai | coverage-gap / unverified-endpoint | 180 | no — Covered indirectly by Meta newsroom; dedicated endpoint unverified | Not attempted |
| coverage-openreview | OpenReview | https://openreview.net | unconfigured | ai | coverage-gap / unverified-endpoint | 180 | no — Requires a defined venue query and validated pagination | Not attempted |
| coverage-physical-intelligence | Physical Intelligence | https://www.physicalintelligence.company | unconfigured | ai | coverage-gap / unverified-endpoint | 180 | no — No verified permitted dated endpoint configured | Not attempted |
| coverage-reuters | Reuters | https://www.reuters.com | unconfigured | ai | coverage-gap / unverified-endpoint | 180 | no — No accessible public feed verified | Not attempted |
| coverage-github-security-advisories | GitHub Security Advisories | https://github.com/advisories | unconfigured | ai | coverage-gap / unverified-endpoint | 180 | no — Requires validated ecosystem query and rate budget | Not attempted |

## Runtime fields

Last attempt, last successful fetch, next target attempt, HTTP status, consecutive failures, empty responses and observed item count are stored in generated/feed-health.json and displayed at health.html. Validator/cache state lives under .scratch/collector-cache and is restored in Actions. Disabled sources receive no automated fetches. Official URLs are source-owned origins or exact configured repository URLs. Feed endpoint success is not fact verification. A working release feed may still have no published releases.
