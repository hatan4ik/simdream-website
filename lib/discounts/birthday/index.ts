/**
 * Birthday discount module: pure engine (no React, no I/O). Public entry point.
 */
export * from './constants';
export * from './booking-discount';
export * from './copy';
export * from './eligibility';
export * from './evaluate';
export * from './money';
export { addDays, daysInMonth, formatIsoDate, isLeapYear, parseIsoDate, type CivilDate } from './civil-date';
