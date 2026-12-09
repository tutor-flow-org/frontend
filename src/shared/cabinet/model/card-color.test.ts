import { describe, expect, it } from "vitest";
import { cardColor } from "./card-color";

describe("cardColor", () => {
  it("один и тот же ID — один цвет", () => {
    const ids = ["4ab36461-c66f", "4ab36461-c670", "4ab36461-c671", "4ab36461-c672"];
    const first = ids.map((id) => [id, cardColor(id)] as const);
    // В другом порядке карточки сохраняют собственный цвет, а разные карточки
    // не превращаются в один общий цвет.
    expect(Object.fromEntries([...ids].reverse().map((id) => [id, cardColor(id)]))).toEqual(
      Object.fromEntries(first),
    );
    expect(new Set(first.map(([, color]) => color)).size).toBeGreaterThan(1);
    expect(first.map(([, color]) => color)).toEqual(
      first.map(() => expect.stringMatching(/^(peach|mint|rose|sky|lilac|teal)$/)),
    );
  });
});
