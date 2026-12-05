import { MoneyPipe } from './money-pipe';

describe('MoneyPipe', () => {
  const pipe = new MoneyPipe();

  it('formats a decimal string with its currency and keeps precision', () => {
    const text = pipe.transform('12500.00', 'SGD');
    expect(text).toContain('12,500.00');
    expect(text).toMatch(/SGD|S\$/);
    expect(pipe.transform('9007199254740993.10', 'HKD')).toContain('9,007,199,254,740,993.10');
  });

  it('shows a dash for a missing amount', () => {
    expect(pipe.transform(null, 'SGD')).toBe('—');
  });
});
