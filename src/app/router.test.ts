import { afterEach, expect, it, vi } from "vitest";
import { createMemoryRouter } from "react-router-dom";
import { bindRouter, navigate } from "./router";

afterEach(() => vi.unstubAllGlobals());

it("заменяет приглашение, сохраняет параметры маршрута и не возвращает секрет кнопкой Назад", async () => {
  const scrollTo = vi.fn();
  vi.stubGlobal("window", { dispatchEvent: vi.fn(), scrollTo });
  const router = createMemoryRouter([{ path: "*" }], {
    initialEntries: ["/", "/invite#token=old"],
    initialIndex: 1,
  });
  bindRouter(router);
  try {
    navigate("/student?card=mine", { replace: true, scroll: false });
    await vi.waitFor(() =>
      expect(router.state.location).toMatchObject({
        pathname: "/student",
        search: "?card=mine",
        hash: "",
      }),
    );
    navigate("/teacher/schedule?view=week#details", { scroll: false });
    await vi.waitFor(() =>
      expect(router.state.location).toMatchObject({
        pathname: "/teacher/schedule",
        search: "?view=week",
        hash: "#details",
      }),
    );
    await router.navigate(-1);
    expect(router.state.location).toMatchObject({ pathname: "/student", search: "?card=mine" });
    await router.navigate(-1);
    expect(router.state.location).toMatchObject({ pathname: "/", hash: "" });
    expect(scrollTo).not.toHaveBeenCalled();
  } finally {
    router.dispose();
  }
});
