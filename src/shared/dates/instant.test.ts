import { describe, expect, it } from "vitest";
import { formatInstant, formatInstantDate, timezoneLabel } from "./instant";

describe("formatInstant", () => {
  it("показывает пояс выбранной недели, включая переход часов", () => {
    const start = "2026-03-23T00:00:00Z";
    const end = "2026-03-29T20:00:00Z";
    expect(timezoneLabel("Asia/Novosibirsk", start, end)).toBe("Новосибирск (UTC+7)");
    expect(timezoneLabel("Europe/Berlin", start, end)).toContain("UTC+1 → UTC+2");
    expect(timezoneLabel("Asia/Kolkata", start)).toContain("UTC+5:30");
  });
  it("показывает момент в поясе профиля", () => {
    expect(formatInstantDate("2026-11-30T20:30:00Z", "Asia/Novosibirsk")).toBe("1 декабря");
    expect(formatInstant("2026-11-30T20:30:00Z", "Europe/Moscow")).toBe("30 ноября в 23:30");
  });
});
