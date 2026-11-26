export function isPrivateIPv4(address: string | undefined): boolean {
  const parts = address?.replace(/^::ffff:/, "").split(".");
  if (
    parts?.length !== 4 ||
    !parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)
  )
    return false;
  const [first, second] = parts.map(Number);
  return (
    first === 10 ||
    (first === 192 && second === 168) ||
    (first === 172 && second >= 16 && second <= 31)
  );
}
