/**
 * Launch switch for WoW: Forever in production. While false, the site ships
 * /forever unlisted: the URLs work, but there is no Retail / Forever switch,
 * no menu entry and no prerendered page, and the pages ask not to be indexed.
 * Set it to true to launch.
 *
 * Its own file, with no imports, because scripts/prerender.mjs reads it from
 * Node, where import.meta.env does not exist.
 */
export const FOREVER_LAUNCHED: boolean = false;
