// Run against a local production build, e.g. node scripts/check-public-pages.mjs http://127.0.0.1:3000
import assert from "node:assert/strict";
import { chromium } from "playwright";


const base = process.argv[2] ?? "http://127.0.0.1:3000";
const site = "https://pairfect.site";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const page = await context.newPage();
  const errors = [];
  const check = (result, message) => { if (!result) errors.push(message); };
  await context.route("**/*", route => route.request().url().startsWith(base + "/") ? route.continue() : route.abort());
  const sitemap = await (await context.request.get(base + "/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, value]) => {
    assert.equal(new URL(value).origin, site);
    return new URL(value).pathname;
  });
  assert.equal(new Set(paths).size, paths.length);
  for (const path of ["/", "/tools/photo-booth", "/tools/bouquet", "/tools/love-letter", "/paired-alternatives"]) {
    assert(paths.includes(path), "Missing from sitemap " + path);
  }
  const shares = ["/onboarding", "/love-letter", "/bouquet", "/mixtape", "/gratitude-jar", "/moments", "/photo-booth", "/cinema"];
  const robots = await (await context.request.get(base + "/robots.txt")).text();
  // Pairfect's default group uses simple prefixes and exact paths ending in $.
  const group = robots.split(/User-Agent:\s*\*/i)[1]?.split(/User-Agent:/i)[0];
  assert(group, "Missing default robots group");
  const rules = [...group.matchAll(/^Disallow:\s*(\/\S*)/gmi)].map(([, path]) => path);
  function blocked(path) {
    return rules.some(rule => rule.endsWith("$") ? path === rule.slice(0, -1) : path.startsWith(rule));
  }
  for (const path of paths) check(!blocked(path), path + " blocked in robots.txt");
  for (const path of shares) {
    check(blocked(path) && blocked(path + "?share=EXAMPLE"), path + " share rule missing");
  }
  const graph = new Map();
  const images = new Set();
  for (const path of [...paths, ...shares]) {
    const share = shares.includes(path);
    const preview = path === "/onboarding" ? "?code=7813" : share ? "?share=PRIVATE_PREVIEW_CHECK" : "";
    const res = await context.request.get(base + path + preview, {
      headers: { "User-Agent": "Googlebot" },
    });
    check(res.status() === 200, path + " status " + res.status());
    const html = await res.text();
    const meta = await page.evaluate(html => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const attr = selector => doc.querySelector(selector)?.getAttribute("content");
      return {
        title: doc.title,
        canonical: doc.querySelector("link[rel=canonical]")?.getAttribute("href"),
        url: attr('meta[property="og:url"]'),
        image: attr('meta[property="og:image"]'),
        twitter: attr('meta[name="twitter:image"]'),
        robots: attr('meta[name=robots]'),
        headings: doc.querySelectorAll("h1").length,
        links: [...doc.links].map(a => a.getAttribute("href")),
        types: [...doc.querySelectorAll('script[type="application/ld+json"]')].flatMap(s => {
          const json = JSON.parse(s.textContent);
          return (json["@graph"] ?? [json]).map(x => x["@type"]);
        }),
      };
    }, html);
    const url = site + path;
    check(new URL(meta.canonical).href === url && new URL(meta.url).href === url, path + " canonical or og:url " + meta.canonical + " " + meta.url);
    check(Boolean(meta.robots?.includes("noindex")) === share, path + " robots " + meta.robots);
    check(!meta.title.includes("Pairfect | Pairfect"), path + " duplicated branding");
    check(meta.image?.startsWith(site + "/social/") && meta.twitter === meta.image, path + " social image mismatch");
    if (share) {
      const marker = path === "/onboarding" ? "7813" : "PRIVATE_PREVIEW_CHECK";
      check(!JSON.stringify(meta).includes(marker), path + " private preview");
    }
    else if (!["/pricing", "/privacy"].includes(path)) {
      check(meta.headings === 1, path + " H1 count " + meta.headings);
      check(meta.types.includes(path === "/" ? "SoftwareApplication" : "BreadcrumbList"), path + " missing schema");
      check(meta.types.includes("FAQPage"), path + " missing FAQ");
    }
    graph.set(path, meta.links.filter(a => paths.includes(a)));
    if (meta.image && !images.has(meta.image)) {
      images.add(meta.image);
      const img = await context.request.get(base + new URL(meta.image).pathname);
      check(img.ok(), path + " missing preview");
      if (img.ok()) {
        const jpeg = (await img.body()).toString("base64");
        const { width, height } = await page.evaluate(async data => {
          const image = new Image();
          image.src = "data:image/jpeg;base64," + data;
          await image.decode();
          return { width: image.naturalWidth, height: image.naturalHeight };
        }, jpeg);
        check(width === 1200 && height === 630, path + " preview dimensions");
      }
    }
  }
  // Follow the comparison CTA signed out. A redirect to sign-in also returns 200.
  await page.goto(base + "/paired-alternatives");
  await page.locator('a[href="/play/love-match"]').first().click();
  await page.waitForURL(url => url.pathname === "/play/love-match" || url.pathname === "/login");
  check(new URL(page.url()).pathname === "/play/love-match", "Guest Love Match link redirected to sign-in");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(base + "/");
  const booth = page.getByRole("link", { name: /Solo photo booth.*Open booth/i });
  check(await booth.isVisible() && await booth.getAttribute("href") === "/tools/photo-booth", "Missing mobile booth link");
  check(!/end.to.end encrypt/i.test(await page.locator("body").innerText()), "Outdated encryption claim");
  await page.locator("#free-tools").scrollIntoViewIfNeeded();
  check(await page.locator('section[aria-labelledby="free-tools"] video').count() === 0, "Unexpected autoplay in reduced motion");

  await page.setViewportSize({ width: 1440, height: 900 });
  const print = page.getByRole("button", { name: "Preview photobooth strip with four poses" });
  await print.click({ timeout: 5000 });
  await print.locator('[data-printing="true"]').waitFor({ timeout: 5000 });

  const seen = new Set(["/"]);
  for (const path of seen) for (const next of graph.get(path) ?? []) seen.add(next);
  for (const path of paths) check(seen.has(path), path + " unreachable");
  console.log({ sitemap: paths.length, reachable: seen.size, shares: shares.length, images: images.size, errors });
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
