import {describe, it, expect} from "vitest";
import {getSiteFromUrl} from "../src/lib/sites.js";

describe("getSiteFromUrl", () => {
    it("returns the hostname of a web page", () => {
        expect(getSiteFromUrl("https://github.com/user/repo?tab=1")).toBe("github.com");
    });

    it("treats www and non-www as the same site", () => {
        expect(getSiteFromUrl("https://www.github.com/")).toBe("github.com");
    });

    it("only removes a leading 'www.'", () => {
        expect(getSiteFromUrl("https://wwwsite.com/")).toBe("wwwsite.com");
    });

    it("keeps other subdomains", () => {
        expect(getSiteFromUrl("https://docs.github.com/")).toBe("docs.github.com");
    });

    it("ignores the port", () => {
        expect(getSiteFromUrl("https://localhost:8080/page")).toBe("localhost");
    });

    it.each(["chrome://extensions", "chrome-extension://abcdef/popup.html", "file:///C:/notes.txt", "about:blank"])(
        "returns null for a non-website page: %s",
        (url) => {
            expect(getSiteFromUrl(url)).toBeNull();
        }
    );

    it.each([undefined, null, "", "not a url"])("returns null for missing or invalid input: %s", (url) => {
        expect(getSiteFromUrl(url)).toBeNull();
    });
});
