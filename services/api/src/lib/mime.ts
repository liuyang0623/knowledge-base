/** Compare MIME types ignoring parameters (e.g. charset) and case. */
export function mimeEssentials(value: string): string {
  return value.split(";")[0]!.trim().toLowerCase();
}

export function mimeTypesMatch(
  declared: string,
  actual: string | undefined,
): boolean {
  if (actual == null || actual.trim() === "") return true;
  return mimeEssentials(declared) === mimeEssentials(actual);
}
