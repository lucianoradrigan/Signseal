/** el archivo principal que carga una página, con su hash: cambia en cada build que cambia algo. null si no lo tiene */
export const entryOf = (html: string): string | null => html.match(/\/assets\/index-[\w-]+\.js/)?.[0] ?? null;
