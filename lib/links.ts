export function normalizeHttpsLink(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const link = new URL(value.trim());
    return link.protocol === "https:" && !link.username && !link.password ? link.toString() : "";
  } catch {
    return "";
  }
}
