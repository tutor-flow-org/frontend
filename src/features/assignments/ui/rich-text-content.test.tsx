import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RichTextContent from "./rich-text-content";

describe("BR-102: безопасное отображение учебного условия", () => {
  it("показывает форматированный текст, список и формулу без изменения источника", () => {
    const html = renderToStaticMarkup(
      <RichTextContent value={"**Условие**\n\n- Пункт\n\n$x^2 + \\frac{1}{2}$"} />,
    );
    expect(html).toContain("<strong>Условие</strong>");
    expect(html).toContain("<li>Пункт</li>");
    expect(html).toContain('<math xmlns="http://www.w3.org/1998/Math/MathML"');
  });
  it("не исполняет HTML, опасные URL и команды TeX, не загружает внешние изображения", () => {
    const html = renderToStaticMarkup(
      <RichTextContent
        value={
          "<script>alert(1)</script>\n\n[опасная](javascript:alert%281%29)\n\n![Внешнее изображение](https://example.test/image.png)\n\n$\\href{javascript:alert(1)}{текст}$\n\n$\\htmlClass{injected}{x}$"
        }
      />,
    );
    expect(html).not.toMatch(/<(script|iframe|img)\b|href="javascript:|class="injected"/);
    expect(html).toContain('href="https://example.test/image.png"');
    expect(html).toContain('rel="noopener noreferrer"');
  });
  it("ограничивает раскрытие макросов и сохраняет остальное условие при ошибке формулы", () => {
    const html = renderToStaticMarkup(
      <RichTextContent value={"$\\def\\a{\\a}\\a$\n\nПродолжение условия"} />,
    );
    expect(html).toContain("Продолжение условия");
    expect(html).toContain("katex-error");
  });
});
