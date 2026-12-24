// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#0c4f56;--surface:#f3f7f6;--text:#10282b;--accent:#12383c;--secondary:#e7f1f0;--on-accent:#f4fbfa}html,body{background:var(--background);color:#f4fbfa}";
