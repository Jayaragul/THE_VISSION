export function starGrowth(repository, observations) {
  const points = observations.map(observation=>({
    at:observation.observedAt,
    stars:observation.repositories.find(row=>row.repository===repository)?.stars
  })).filter(point=>Number.isInteger(point.stars) && Number.isFinite(Date.parse(point.at))).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  if (points.length<2 || points[0].at===points.at(-1).at) return null;
  return {delta:points.at(-1).stars-points[0].stars,from:points[0].at,to:points.at(-1).at};
}
