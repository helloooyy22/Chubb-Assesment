import { Pipe, PipeTransform } from '@angular/core';

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
];

/** "3 days ago" style text for an ISO timestamp. Evaluated when the view renders. */
@Pipe({ name: 'timeAgo' })
export class TimeAgoPipe implements PipeTransform {
  private readonly rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

  transform(iso: string): string {
    const diff = Date.parse(iso) - Date.now();
    for (const [unit, ms] of UNITS) {
      if (Math.abs(diff) >= ms) {
        return this.rtf.format(Math.trunc(diff / ms), unit);
      }
    }
    return this.rtf.format(0, 'minute');
  }
}
