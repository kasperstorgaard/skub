/** Whether two instants share a UTC day, the clock the daily puzzle changes on. */
export function isSameUtcDay(a: Date, b: Date): boolean {
  return a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
}
