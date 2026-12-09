/** Пользовательский ввод не должен молча менять местное время. */
export class LocalTimeError extends Error {
  constructor() {
    super("Местное время неоднозначно или не существует. Выберите другое время.");
    this.name = "LocalTimeError";
  }
}
