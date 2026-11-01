// Starter source. Copy this folder to sources/<your-source-id>/, then edit source.json and this file.
// The file is plain JavaScript run by the app; it has no imports, so everything lives in this file.
// Selectors below (a.series, h1, a.chapter, img.page…) are placeholders: replace them with the
// ones used by the target website.

// Base address of the website. Used to build absolute URLs.
const BASE_URL = "https://example.com";

// Turns a listing/search page into a list of manga entries.
// Entries only need the fields shown in a grid (key, title, cover); full details and chapters
// are requested later through getMangaUpdate.
function parseListing(html, baseUrl) {
  return html
    .querySelectorAll("a.series")
    .map((link) => {
      const href = link.getAttribute("href");
      if (!href) return null;
      // Links on the page may be relative, so resolve them against the page URL.
      const url = new URL(href, baseUrl).toString();
      // `key` identifies the manga inside this source. The last URL segment is usually stable.
      const key = url.split("/").pop() ?? url;
      return {
        key,
        title: link.text.trim() || key,
        cover: link.querySelector("img")?.getAttribute("src") ?? undefined,
        url,
      };
    })
    .filter(Boolean);
}

// The `@type` comment gives editor autocomplete and lets `npx -p typescript tsc -p .` check the
// shape of everything this source returns. It has no effect at runtime.
/** @type {import("../../types/tamdok").TamdokSourceModule} */
const source = {
  // Search results. Called with an empty `query` when the user opens the source without searching,
  // and again with `page` + 1 when the list is scrolled to the end.
  // `filters` (also in the params) holds the values chosen in the filter sheet, if the source has any.
  async getSearchMangaList({ query, page }, ctx) {
    const url = new URL("/search", BASE_URL);
    url.searchParams.set("page", String(page));
    if (query) url.searchParams.set("q", query);
    // Always use ctx.request instead of fetch(): it adds throttling, retries and Cloudflare clearance.
    const response = await ctx.request.get(url.toString());
    // html() returns a node-html-parser element (querySelector, querySelectorAll, getAttribute, text).
    const html = response.html();
    const entries = parseListing(html, response.url);
    // Tell the app whether another page exists. An empty page ends the list here.
    return { entries, hasNextPage: entries.length > 0 };
  },

  // Fills in a manga. `manga` is what the app already knows (at least `key`).
  // The two flags say what is missing, so skip the work for data that is not requested.
  async getMangaUpdate(manga, needsDetails, needsChapters, ctx) {
    const response = await ctx.request.get(
      manga.url ?? `${BASE_URL}/series/${manga.key}`,
    );
    const html = response.html();
    // Start from the existing manga so fields that are not refreshed are kept.
    const updated = { ...manga, url: response.url };
    if (needsDetails) {
      updated.title = html.querySelector("h1")?.text.trim() ?? manga.title;
      updated.description = html.querySelector(".description")?.text.trim();
      updated.cover =
        html.querySelector("img.cover")?.getAttribute("src") ?? manga.cover;
      // Other optional fields: authors, artists, tags, altTitles, status
      // ("ongoing" | "completed" | "hiatus" | "cancelled"), contentRating ("safe" | "suggestive" | "nsfw")
      // and viewer ("rtl" | "ltr" | "webtoon" | "vertical") to choose the default reading mode.
    }
    if (needsChapters) {
      updated.chapters = html
        .querySelectorAll("a.chapter")
        .map((link, index) => {
          const href = link.getAttribute("href");
          // `key` must be unique among the chapters of one manga.
          const key = href?.split("/").pop() ?? String(index + 1);
          return {
            key,
            title: link.text.trim() || `Chapter ${key}`,
            // Used for sorting and for "continue reading". Fall back to the position in the list.
            chapterNumber: Number(key) || index + 1,
            url: href ? new URL(href, response.url).toString() : undefined,
            // Optional: volumeNumber, dateUploaded (Unix seconds), scanlators, language, locked.
          };
        });
    }
    return updated;
  },

  // Returns the pages of one chapter, in reading order.
  async getPageList(manga, chapter, ctx) {
    const response = await ctx.request.get(
      chapter.url ?? `${BASE_URL}/series/${manga.key}/${chapter.key}`,
    );
    const html = response.html();
    return html
      .querySelectorAll("img.page")
      .map((img) => ({
        url: img.getAttribute("src") ?? undefined,
      }))
      // Drop images without an address, such as placeholders.
      .filter((page) => page.url);
  },

  // Optional functions that this template leaves out: getHome (home page layout), getListings and
  // getMangaList (named lists such as "Popular"), getFilters (filter definitions).
};

// The app reads the source from module.exports.
module.exports = { source };
