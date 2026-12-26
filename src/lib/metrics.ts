export type Rate = { value: number | null; numerator: number; denominator: number };

export function rate(numerator: number, denominator: number): Rate {
  return { value: denominator === 0 ? null : numerator / denominator, numerator, denominator };
}

export function formatRate(value: Rate) {
  return value.value === null ? 'Not enough data' : `${Math.round(value.value * 100)}% (${value.numerator}/${value.denominator})`;
}
