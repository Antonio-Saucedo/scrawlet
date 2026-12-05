// Turns a tab's url into the notes site key where notes can be used.
export function getSiteFromUrl(urlString) {
    if (!urlString) return null;

    let url;
    try {
        url = new URL(urlString);
    } catch {
        return null; // Not a valid url.
    }

    // Notes only available for websites, not internal pages (chrome://, file://, etc.).
    if (!["http:", "https:"].includes(url.protocol)) return null;

    // Treat www.example.com and example.com as the same site.
    return url.hostname.replace(/^www\./, "");
}
