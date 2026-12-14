import { describe, expect, it } from 'vitest';

import {
  dateToTimeOnly,
  formTimeOnlyCodec,
  isPastSchedule,
  timeOnlyToDate,
  toScheduledDate,
} from './time-only.util';

describe('TimeOnly', () => {
  describe('dateToTimeOnly', () => {
    it('should convert a date to time only', () => {
      const timeOnly = dateToTimeOnly(new Date(2026, 1, 1, 10));
      expect(timeOnly).toEqual({ hours: 10, minutes: 0, seconds: 0 });
    });

    it('should return null on invalid date', () => {
      const timeOnly = dateToTimeOnly(new Date(NaN));
      expect(timeOnly).toBeNull();
    });
  });

  describe('timeOnlyToDate', () => {
    it('should convert a time only object to a date', () => {
      const date = timeOnlyToDate({ hours: 10, minutes: 11, seconds: 12 });
      expect(date).toEqual(new Date(2026, 0, 10, 10, 11, 12));
    });

    it('should return null on invalid date', () => {
      const date = timeOnlyToDate({ hours: NaN, minutes: 0, seconds: 0 });
      expect(date).toBeNull();
    });
  });

  describe('toScheduledDate', () => {
    it('should combine a date-only and a time-only into a local date', () => {
      const date = toScheduledDate({ year: 2026, month: 9, day: 15 }, { hours: 14, minutes: 30, seconds: 0 });
      expect(date).toEqual(new Date(2026, 8, 15, 14, 30, 0));
    });

    it('should return null when the pair is incomplete', () => {
      expect(toScheduledDate({ year: 2026, month: 9, day: 15 }, null)).toBeNull();
      expect(toScheduledDate(null, { hours: 14, minutes: 30, seconds: 0 })).toBeNull();
    });
  });

  describe('isPastSchedule', () => {
    const date = { year: 2026, month: 9, day: 15 };
    const time = { hours: 14, minutes: 30, seconds: 0 };

    it('should be true once the schedule has passed', () => {
      expect(isPastSchedule(date, time, new Date(2026, 8, 15, 14, 31))).toBe(true);
    });

    it('should be false before the schedule', () => {
      expect(isPastSchedule(date, time, new Date(2026, 8, 15, 14, 29))).toBe(false);
    });

    it('should be false when the pair is incomplete', () => {
      expect(isPastSchedule(date, null, new Date(2030, 0, 1))).toBe(false);
    });
  });

  describe('formTimeOnlyCodec', () => {
    it('should convert a string to TimeOnly', () => {
      const result = formTimeOnlyCodec.parse('10:11:12');
      expect(result).toEqual({ hours: 10, minutes: 11, seconds: 12 });
    });

    it('should convert a string without seconds to TimeOnly', () => {
      const result = formTimeOnlyCodec.parse('10:11');
      expect(result).toEqual({ hours: 10, minutes: 11, seconds: 0 });
    });

    it('should convert timeOnly to string', () => {
      const result = formTimeOnlyCodec.encode({ hours: 10, minutes: 11, seconds: 0 });
      expect(result).toBe('10:11');
    });
  });
});
