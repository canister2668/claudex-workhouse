export type EmbeddedAppIconName = "app-window" | "sparkles" | "wand" | "palette" | "book-open" | "image";
export type EmbeddedAppInfo = { id: string; title: string; icon: EmbeddedAppIconName; path: string };

const ICONS = new Set<EmbeddedAppIconName>(["app-window", "sparkles", "wand", "palette", "book-open", "image"]);

// Accepts the /api/embedded-apps response and drops anything malformed, so a
// bad registry entry can never produce a frame outside /api/apps/.
export function normalizeEmbeddedApps(value: unknown): EmbeddedAppInfo[] {
  const list = Array.isArray((value as any)?.apps) ? (value as any).apps : [];
  return list.flatMap((item: any) => {
    const id = typeof item?.id === "string" && /^[a-z0-9][a-z0-9-]{0,39}$/.test(item.id) ? item.id : null;
    if (!id) return [];
    const path = `/api/apps/${id}/`;
    if (item.path !== path) return [];
    const title = typeof item.title === "string" && item.title.trim() ? item.title.trim().slice(0, 40) : id;
    const icon = ICONS.has(item.icon) ? item.icon as EmbeddedAppIconName : "app-window";
    return [{ id, title, icon, path }];
  });
}
