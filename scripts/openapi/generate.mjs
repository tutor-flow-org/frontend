import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import openapiTS, { astToString } from "openapi-typescript";
import ts from "typescript";
import { format, resolveConfig } from "prettier";

const source = JSON.parse(await readFile(new URL("./source.json", import.meta.url), "utf8"));
const output = fileURLToPath(new URL("../../src/shared/api/contract.gen.ts", import.meta.url));
const args = process.argv.slice(2);
const schemaPath = args.find((arg) => arg !== "--check");
const schema = await readFile(schemaPath ?? new URL("./openapi.json", import.meta.url));

if (createHash("sha256").update(schema).digest("hex") !== source.sha256)
  throw new Error("Схема OpenAPI не совпадает с закреплённой ревизией backend");

const ast = await openapiTS(JSON.parse(schema.toString("utf8")), {
  alphabetize: true,
  defaultNonNullable: false,
  transform(schemaObject) {
    if (schemaObject.type === "string" && schemaObject.format === "binary") {
      return ts.factory.createTypeReferenceNode("Blob");
    }
  },
});
const header =
  "// Сгенерировано из " +
  source.repository +
  "@" +
  source.commit +
  ":" +
  source.path +
  ".\n// Обновление: npm run api:generate. Не редактировать вручную.\n\n";
const options = {
  ...(await resolveConfig(output, { editorconfig: true })),
  filepath: output,
};
// Повторное форматирование нормализует переносы union-типов, которые печатает TypeScript.
const generated = await format(await format(header + astToString(ast), options), options);

if (args.includes("--check")) {
  if ((await readFile(output, "utf8")) !== generated)
    throw new Error("Типы API устарели. Выполните npm run api:generate.");
} else {
  await writeFile(output, generated);
}
