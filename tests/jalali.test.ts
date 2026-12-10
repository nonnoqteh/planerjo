import { describe, expect, it } from 'vitest';
import { gregorianToJalali, jalaliToGregorian } from '../src/utils/jalali';

describe('jalali date conversion', () => {
  it('converts Nowruz 1403 (2024-03-20) accurately', () => {
    expect(gregorianToJalali(2024, 3, 20)).toEqual({
      jy: 1403,
      jm: 1,
      jd: 1,
    });
  });

  it('round-trips Jalali to Gregorian and back', () => {
    const g = jalaliToGregorian(1405, 9, 17);
    expect(gregorianToJalali(g.gy, g.gm, g.gd)).toEqual({
      jy: 1405,
      jm: 9,
      jd: 17,
    });
  });
});
