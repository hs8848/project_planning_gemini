const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatSprintCode(sprintNumber: number): string {
  const padded = String(Math.max(1, Math.trunc(sprintNumber))).padStart(3, '0');
  return `S-${padded}`;
}

export function formatDateDdMmmYy(input: Date | string): string {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (/^\d{2}-[A-Za-z]{3}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return trimmed;
    }
    return formatDateDdMmmYy(parsed);
  }
  const day = String(input.getDate()).padStart(2, '0');
  const month = MONTHS[input.getMonth()];
  const year = String(input.getFullYear()).slice(-2);
  return `${day}-${month}-${year}`;
}

export function formatSp(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatSignedSp(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (rounded > 0) return `+${formatSp(rounded)}`;
  return formatSp(rounded);
}
