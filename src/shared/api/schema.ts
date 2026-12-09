import type { components } from "./contract.gen";

export type Schema<Name extends keyof components["schemas"]> = components["schemas"][Name];
