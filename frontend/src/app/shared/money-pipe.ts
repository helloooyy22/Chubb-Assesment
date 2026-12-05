import { Pipe, PipeTransform } from '@angular/core';

/** Display only: formats a decimal string with its currency. Never used for arithmetic. */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(amount: string | null | undefined, currency: string): string {
    if (amount === null || amount === undefined) {
      return '—';
    }
    // Intl.NumberFormat v3 formats decimal strings exactly, but the bundled TS lib only types number | bigint.
    // The cast avoids a lossy Number() conversion.
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount as unknown as number);
  }
}
