import { Pipe, PipeTransform } from '@angular/core';

/** 48_210_000 → "$48.2m", 640_000 → "$640k". */
export function compactUsd(value: number | null | undefined): string {
  if (value == null || isNaN(value)) return '–';
  const abs = Math.abs(value);
  if (abs >= 1e9) return `$${(value / 1e9).toFixed(2)}bn`;
  if (abs >= 1e6) return `$${(value / 1e6).toFixed(1)}m`;
  if (abs >= 1e3) return `$${Math.round(value / 1e3)}k`;
  return `$${Math.round(value)}`;
}

@Pipe({ name: 'compactUsd' })
export class CompactUsdPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return compactUsd(value);
  }
}
