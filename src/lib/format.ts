import type { CurrencyCode } from "@/types/stock";

const locale = "ko-KR";

export const currency = (value: number | null, currencyCode: CurrencyCode = "USD") => {
  if (value === null || !Number.isFinite(value)) return "데이터 없음";

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    maximumFractionDigits: currencyCode === "KRW" ? 0 : 2
  }).format(value);
};

export const compactNumber = (value: number | null, currencyCode?: CurrencyCode) => {
  if (value === null || !Number.isFinite(value)) return "데이터 없음";
  const fractionDigits = currencyCode === "KRW" ? 0 : 1;

  return new Intl.NumberFormat(locale, {
    notation: "compact",
    minimumFractionDigits: currencyCode ? fractionDigits : 1,
    maximumFractionDigits: currencyCode ? fractionDigits : 1,
    ...(currencyCode
      ? {
          style: "currency" as const,
          currency: currencyCode,
          minimumFractionDigits: fractionDigits,
          maximumFractionDigits: fractionDigits
        }
      : {})
  }).format(value);
};

export const percent = (value: number | null, digits = 1) => {
  if (value === null || !Number.isFinite(value)) return "데이터 없음";
  return `${(value * 100).toFixed(digits)}%`;
};

export const ratio = (value: number | null, suffix = "x") => {
  if (value === null || !Number.isFinite(value)) return "데이터 없음";
  return `${value.toFixed(2)}${suffix}`;
};
