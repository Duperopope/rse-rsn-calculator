'use strict';

function minutes(time) {
  const [hours, mins] = time.split(':').map(Number);
  return hours * 60 + mins;
}

// Le CSV peut rattacher la partie après minuit à la date du début du service.
// Conserver l'ordre de service fourni par l'analyseur, pas l'ordre des heures.
function dutyIntervals(activities) {
  let offset = 0;
  let previous = -1;
  const intervals = [];
  for (const activity of activities) {
    const start = minutes(activity.heure_debut);
    if (start < previous) offset += 1440;
    previous = start;
    if (['pause', 'repos', 'ferry'].includes(activity.type)) continue;
    const end = minutes(activity.heure_fin);
    intervals.push([offset + start, offset + end + (end <= start ? 1440 : 0)]);
  }
  return intervals;
}

// Hypothèse de planification : le premier service commence à la fin du repos
// précédent. Une plage non renseignée est disponible, pas un repos prouvé.
// Les pauses séparées par une activité ne forment jamais un seul bloc.
// Articles 4 et 8 : https://eur-lex.europa.eu/eli/reg/2006/561/2024-05-22/fra
function estimateDailyRest(activities, nextDay, crew) {
  const intervals = dutyIntervals(activities);
  if (!intervals.length) return 1440;
  const deadline = intervals[0][0] + (crew === 'double' ? 1800 : 1440);
  let longest = 0;
  let busyUntil = intervals[0][0];
  for (const [start, end] of intervals) {
    longest = Math.max(longest, Math.min(start, deadline) - busyUntil);
    busyUntil = Math.max(busyUntil, end);
  }
  const next = dutyIntervals(nextDay);
  const limit = next.length ? Math.min(deadline, 1440 + next[0][0]) : deadline;
  return Math.max(longest, limit - busyUntil);
}

module.exports = { estimateDailyRest };
