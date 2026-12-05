import { readFileSync, readdirSync, statSync } from 'node:fs';
import { atomicWrite } from './lib/harvest-safety.mjs';
const read = path => JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const latest = readdirSync(new URL('../generated/candidates/',import.meta.url)).filter(file=>/^\d{4}-\d{2}-\d{2}\.json$/.test(file)).sort().at(-1);
const candidates=read('generated/candidates/'+latest), models=read('generated/models.json').models;
const registry=read('input/collection.json'),coverage=read('generated/coverage/latest.json');
const latencies=candidates.items.filter(item=>!item.announcementType?.startsWith('replace')).map(item=>Date.parse(item.firstDiscoveredAt || '')-Date.parse(item.originalPublishedAt || item.publishedAt || '')).filter(ms=>Number.isFinite(ms)&&ms>=0&&ms<=86400000).sort((a,b)=>a-b);
const fields=['architecture','totalParametersBillions','context','modalities','license','api','pricing','quantization','frameworks','benchmarks','hardware'];
const populated=models.reduce((count,model)=>count+fields.filter(field=>model[field]!==null).length,0);
const collection=candidates.collection || {};
const bytes=path=>statSync(new URL('../'+path,import.meta.url)).size;
const report={version:1,harvestedAt:candidates.harvestedAt,
  sources:{registered:registry.sources.length,enabled:registry.sources.filter(source=>source.enabled).length,available:candidates.okCount,universeCoverage:null},
  collection:{...collection,duplicateRate:collection.duplicatesRemoved/(candidates.items.length+collection.duplicatesRemoved),medianPublicationToFirstDiscoveryMinutes:latencies.length?latencies[Math.floor(latencies.length/2)]/60000:null,latencySamples:latencies.length},
  selection:coverage.metrics,ranking:read('generated/intelligence-evaluation.json'),
  metadata:{models:models.length,knownFields:populated,totalFields:models.length*fields.length,completeness:models.length?populated/(models.length*fields.length):null},
  unsupportedFactualClaimRate:null,
  frontend:{homepageUncompressedBytes:bytes('index.html'),calculatorUncompressedBytes:bytes('hardware.html'),measuredBrowserLoadMs:null},
  limitations:['Source availability covers configured endpoints, not every AI development.','Publication-to-discovery samples exclude revisions and items older than 24 hours.','Unknown metadata stays null. Claim accuracy and browser loading time require separate evaluation.']};
atomicWrite(new URL('../generated/intelligence-metrics.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({sources:report.sources,collection:report.collection,metadata:report.metadata,frontend:report.frontend},null,2));
