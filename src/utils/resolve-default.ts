export const resolveDefault = <T>(
  mod: T,
): T extends { default: infer D } ? D : T =>
  ((mod as { default?: unknown }).default ?? mod) as never;
