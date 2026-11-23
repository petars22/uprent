export function selectedCodes(
  items: { code: string }[],
  selection: string[] | null,
) {
  const included = selection && new Set(selection);
  return items
    .filter(({ code }) => !included || included.has(code))
    .map(({ code }) => code);
}
