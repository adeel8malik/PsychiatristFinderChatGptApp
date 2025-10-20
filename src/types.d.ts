declare module 'luxon' {
  export interface Zone {
    readonly isUniversal: boolean;
    readonly type: string;
  }
  export class DateTime {
    static now(): DateTime;
    static fromISO(iso: string): DateTime;
    setZone(zone: string): DateTime;
    startOf(unit: string): DateTime;
    plus(values: { days?: number; hours?: number; minutes?: number }): DateTime;
    set(values: { hour: number; minute: number; second: number; millisecond: number }): DateTime;
    toUTC(): DateTime;
    toISO(options?: { suppressMilliseconds?: boolean }): string | null;
    toFormat(fmt: string): string;
    readonly isValid: boolean;
    readonly offsetNameShort: string;
  }
}


