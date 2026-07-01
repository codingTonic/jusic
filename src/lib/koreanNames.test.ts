import { describe, expect, it } from "vitest";
import { getKoreanCompanyName } from "./koreanNames";

describe("koreanNames utility", () => {
  it("등록된 미국 주식 티커를 영어(한글) 형태로 변환한다", () => {
    expect(getKoreanCompanyName("AAPL", "Apple Inc.")).toBe("Apple Inc.(애플)");
    expect(getKoreanCompanyName("TSLA", "Tesla, Inc.")).toBe("Tesla, Inc.(테슬라)");
    expect(getKoreanCompanyName("NVDA", "Nvidia")).toBe("Nvidia(엔비디아)");
  });

  it("국내 주식은 한글 이름만 노출한다", () => {
    expect(getKoreanCompanyName("005930.KS", "Samsung")).toBe("삼성전자");
    expect(getKoreanCompanyName("000660.KS", "SK Hynix")).toBe("SK하이닉스");
  });

  it("대소문자 및 확장자를 구분하여 알맞게 매핑한다", () => {
    expect(getKoreanCompanyName("aapl", "Apple")).toBe("Apple(애플)");
    expect(getKoreanCompanyName("005930", "삼성전자")).toBe("삼성전자");
  });

  it("등록되지 않은 티커는 fallback 이름을 반환한다", () => {
    expect(getKoreanCompanyName("XYZ", "XYZ Corp.")).toBe("XYZ Corp.");
  });
});
