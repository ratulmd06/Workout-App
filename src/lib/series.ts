type InSeries = { series: string };

/** Neighbors with the same letter belong together: A on its own, then B1 and B2. */
export function groupSeries<T extends InSeries>(items: T[]): T[][] {
  const groups: T[][] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last[0].series[0] === item.series[0]) last.push(item); else groups.push([item]);
  }
  return groups;
}

/** Puts a whole series in another place and gives every series its new letter. */
export function moveSeries<T extends InSeries>(items: T[], from: number, to: number): T[] {
  const groups = groupSeries(items);
  groups.splice(to, 0, ...groups.splice(from, 1));
  return groups.flatMap((group, i) => group.map((item) => ({ ...item, series: String.fromCharCode(65 + (i % 26)) + item.series.slice(1) })));
}
