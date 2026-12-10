package com.duffle.service.extractor.platform;

import com.duffle.service.extractor.ExtractorUtils;
import com.duffle.service.extractor.MetadataExtractor;
import com.duffle.model.Platform;
import com.duffle.dto.ParsePreviewResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.jsoup.Connection;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class FlipkartMetadataExtractor implements MetadataExtractor {

    private static final Logger log = LoggerFactory.getLogger(FlipkartMetadataExtractor.class);

    private static final Pattern URL_PATTERN = Pattern.compile("https?://\\S+");
    private static final Pattern SLUG_PATTERN = Pattern.compile("flipkart\\.com/([^/]+)/p/itm");
    private static final Pattern SHARE_PATTERN_1 = Pattern.compile("(?i)(?:Take a look at this|Check out this|Check this out on Flipkart:?)\\s+(.*?)\\s+on Flipkart");

    private final ObjectMapper objectMapper;

    public FlipkartMetadataExtractor(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    @Override
    public boolean supports(String url) {
        if (url == null) return false;
        String lower = url.toLowerCase();
        return lower.contains("flipkart.com") || lower.contains("dl.flipkart.com") ||
               lower.contains("fkrt.it") || lower.contains("fkrt.co");
    }

    @Override
    public ParsePreviewResponse extract(String rawUrl) {
        String cleanUrl = extractCleanUrl(rawUrl);
        log.info("Processing Flipkart URL: {} (raw: {})", cleanUrl, rawUrl);

        // Extract title from Flipkart mobile app share message if present
        String shareTextTitle = extractTitleFromShareText(rawUrl);
        if (shareTextTitle != null) {
            log.info("Detected title from Flipkart share text: '{}'", shareTextTitle);
        }

        // 1. Resolve mobile short links, intent redirects, and deep links into canonical web URLs
        String targetUrl = resolveFlipkartUrl(cleanUrl);
        log.info("Resolved Flipkart target URL: {}", targetUrl);

        String title = "Flipkart Product";
        String author = "Flipkart";
        String description = "Saved product from Flipkart";
        String thumbnailUrl = "";
        String embedHtml = "";
        String canonicalUrl = targetUrl;

        Document doc = null;

        // 2. Fetch page using Desktop Browser User-Agent with ignoreContentType to handle redirects smoothly
        try {
            doc = fetchDocument(targetUrl, ExtractorUtils.USER_AGENT_BROWSER);
        } catch (Exception e) {
            log.warn("Primary Flipkart fetch failed for {}: {}. Attempting fallback with facebookexternalhit.", targetUrl, e.getMessage());
            try {
                doc = fetchDocument(targetUrl, ExtractorUtils.USER_AGENT_FACEBOOK);
            } catch (Exception ex) {
                log.warn("Fallback Flipkart fetch also failed for {}: {}", targetUrl, ex.getMessage());
            }
        }

        if (doc != null) {
            // Update canonical URL if available
            String ogUrl = ExtractorUtils.getMeta(doc, "og:url", null);
            if (ogUrl != null && !ogUrl.isBlank()) {
                canonicalUrl = ogUrl.trim();
            } else {
                Element canEl = doc.selectFirst("link[rel=canonical]");
                if (canEl != null && canEl.hasAttr("href") && !canEl.attr("href").isBlank()) {
                    canonicalUrl = canEl.attr("href").trim();
                }
            }

            // Extract Title
            String extractedTitle = extractTitle(doc);
            if (extractedTitle != null && !extractedTitle.isBlank()) {
                title = extractedTitle;
            }

            // Extract Thumbnail
            String extractedImage = extractImage(doc);
            if (extractedImage != null && !extractedImage.isBlank()) {
                thumbnailUrl = extractedImage;
            }

            // Extract Description
            String extractedDesc = extractDescription(doc);
            if (extractedDesc != null && !extractedDesc.isBlank()) {
                description = extractedDesc;
            }
        }

        // 3. Fallback 1: If title is still default, try title extracted from share text
        if ("Flipkart Product".equals(title) && shareTextTitle != null && !shareTextTitle.isBlank()) {
            title = shareTextTitle;
            log.info("Using title from Flipkart share text: '{}'", title);
        }

        // 4. Fallback 2: If title is still default, try extracting product name from URL slug
        if ("Flipkart Product".equals(title)) {
            String slugTitle = extractTitleFromSlug(targetUrl);
            if (slugTitle != null && !slugTitle.isBlank()) {
                title = slugTitle;
                log.info("Recovered Flipkart title from URL slug: '{}'", title);
            }
        }

        log.info("Flipkart extraction complete: title='{}', thumbnail='{}', targetUrl='{}'", title, thumbnailUrl, canonicalUrl);
        return new ParsePreviewResponse(canonicalUrl, Platform.FLIPKART, title, author, description, thumbnailUrl, embedHtml);
    }

    /**
     * Resolves Flipkart mobile deep links, short links, and intent URLs into desktop web URLs.
     */
    private String resolveFlipkartUrl(String url) {
        String u = cleanFlipkartTargetUrl(url);

        // Short link resolution (dl.flipkart.com/s/..., fkrt.it/..., fkrt.co/...)
        if (u.contains("dl.flipkart.com/s/") || u.contains("fkrt.it/") || u.contains("fkrt.co/")) {
            for (int hop = 0; hop < 3; hop++) {
                try {
                    // log.debug("Resolving Flipkart short link (hop {}): {}", hop, u);
                    log.info("Resolving Flipkart short link (hop {}): {}", hop, u);
                    Connection.Response resp = Jsoup.connect(u)
                            .userAgent(ExtractorUtils.USER_AGENT_BROWSER)
                            .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                            .ignoreContentType(true)
                            .ignoreHttpErrors(true)
                            .followRedirects(false) // Never auto-follow; Flipkart prepends broken /dlhttp://
                            .execute();

                    String location = resp.header("Location");
                    if (location == null || location.isBlank()) {
                        // Check body for JSON redirectUrl
                        String body = resp.body();
                        if (body != null && body.contains("redirectUrl")) {
                            try {
                                JsonNode node = objectMapper.readTree(body);
                                location = node.path("RESPONSE").path("redirectUrl").asText(null);
                            } catch (Exception ex) {
                                // log.debug("Could not parse JSON redirectUrl: {}", ex.getMessage());
                                log.info("Could not parse JSON redirectUrl: {}", ex.getMessage());
                            }
                        }
                    }

                    if (location != null && !location.isBlank()) {
                        if (location.startsWith("/")) {
                            int httpIdx = location.indexOf("http");
                            if (httpIdx != -1) {
                                location = location.substring(httpIdx);
                            } else {
                                location = "https://www.flipkart.com" + location;
                            }
                        }
                        String cleaned = cleanFlipkartTargetUrl(location);
                        // log.debug("Flipkart short link {} redirected to: {}", u, cleaned);
                        log.info("Flipkart short link {} redirected to: {}", u, cleaned);
                        if (!cleaned.equals(u)) {
                            u = cleaned;
                            // If it's already a product page, stop resolving
                            if (u.contains("/p/itm") || u.contains("/p/")) {
                                return u;
                            }
                            continue;
                        }
                    }
                    break;
                } catch (Exception e) {
                    log.warn("Failed resolving Flipkart short link {}: {}", u, e.getMessage());
                    break;
                }
            }
        }

        return cleanFlipkartTargetUrl(u);
    }

    /**
     * Normalizes any Flipkart mobile URL, embedded intent URL, or deep link to desktop www.flipkart.com
     */
    private String cleanFlipkartTargetUrl(String url) {
        if (url == null || url.isBlank()) return url;
        String u = url.trim();

        // If it is a short link, keep it as-is for resolution
        if (u.contains("dl.flipkart.com/s/") || u.contains("fkrt.it/") || u.contains("fkrt.co/")) {
            return u;
        }

        // Handle embedded URLs like https://dl.flipkart.com/dlhttp://... or /dlhttp://... or dlhttps://...
        int protoIdx = u.indexOf("://");
        int searchStart = (protoIdx != -1) ? protoIdx + 3 : 0;
        int secondHttp = u.indexOf("http", searchStart);
        if (secondHttp != -1) {
            u = u.substring(secondHttp);
        } else if (!u.startsWith("http://") && !u.startsWith("https://")) {
            int httpIdx = u.indexOf("http");
            if (httpIdx != -1) {
                u = u.substring(httpIdx);
            } else {
                u = "https://www.flipkart.com" + (u.startsWith("/") ? "" : "/") + u;
            }
        }

        // Force HTTPS
        if (u.startsWith("http://")) {
            u = "https://" + u.substring(7);
        }

        // Map mobile hosts and deep links to desktop canonical web
        u = u.replace("m.flipkart.com/", "www.flipkart.com/");
        u = u.replace("dl.flipkart.com/dl/", "www.flipkart.com/");
        u = u.replace("dl.flipkart.com/dl", "www.flipkart.com/");
        if (!u.contains("/s/")) {
            u = u.replace("dl.flipkart.com/", "www.flipkart.com/");
        }

        return u;
    }

    private Document fetchDocument(String url, String userAgent) throws Exception {
        return Jsoup.connect(url)
                .userAgent(userAgent)
                .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8")
                .header("Accept-Language", "en-US,en;q=0.9")
                .header("Sec-Ch-Ua", "\"Chromium\";v=\"122\", \"Not(A:Brand\";v=\"24\", \"Google Chrome\";v=\"122\"")
                .header("Sec-Ch-Ua-Mobile", "?0")
                .header("Sec-Ch-Ua-Platform", "\"macOS\"")
                .header("Upgrade-Insecure-Requests", "1")
                .ignoreContentType(true)
                .ignoreHttpErrors(true)
                .followRedirects(true)
                .get();
    }

    private String extractTitle(Document doc) {
        String title = ExtractorUtils.getMeta(doc, "og:title", null);
        if (title == null || title.isBlank()) {
            title = ExtractorUtils.getMeta(doc, "twitter:title", null);
        }

        // Check <head > title> specifically, avoid <svg><title>
        if (title == null || title.isBlank() || "Search Icon".equalsIgnoreCase(title)) {
            Element headTitle = doc.selectFirst("head > title");
            if (headTitle != null && !headTitle.text().isBlank()) {
                title = headTitle.text().trim();
            }
        }

        // Check DOM selectors (Flipkart product title elements)
        if (title == null || title.isBlank() || "Search Icon".equalsIgnoreCase(title)) {
            Element h1 = doc.selectFirst("h1, span.VU-ZEz, span.B_NuCI");
            if (h1 != null && !h1.text().isBlank()) {
                title = h1.text().trim();
            }
        }

        if (title != null) {
            title = cleanTitle(title);
        }

        return title;
    }

    private String cleanTitle(String raw) {
        if (raw == null) return null;
        String t = raw.trim();
        // Remove common Flipkart title suffixes
        t = t.replaceAll("(?i)\\s*\\|\\s*Flipkart\\.com$", "");
        t = t.replaceAll("(?i)\\s*\\|\\s*Flipkart$", "");
        t = t.replaceAll("(?i)\\s*-\\s*Flipkart\\.com$", "");
        t = t.replaceAll("(?i)\\s*-\\s*Flipkart$", "");
        t = t.replaceAll("(?i)\\s*Online\\s+at\\s+best\\s+Price\\s+on\\s+Flipkart.*$", "");
        t = t.replaceAll("(?i)\\s*Online\\s+at\\s+best\\s+Prices\\s+In\\s+India.*$", "");
        t = t.replaceAll("(?i)\\s*at\\s+Best\\s+Price\\s+in\\s+India.*$", "");
        t = t.replaceAll("(?i)\\s*Price\\s+in\\s+India.*$", "");
        t = t.replaceAll("(?i)\\s*Buy\\s+Online.*$", "");
        t = ExtractorUtils.stripQuotes(t);
        return t;
    }

    private String extractTitleFromShareText(String raw) {
        if (raw == null || raw.isBlank()) return null;
        Matcher m1 = SHARE_PATTERN_1.matcher(raw);
        if (m1.find()) {
            return cleanTitle(m1.group(1).trim());
        }
        int urlIdx = raw.indexOf("http");
        if (urlIdx > 0) {
            String prefix = raw.substring(0, urlIdx).trim();
            prefix = prefix.replaceAll("(?i)^Take a look at this\\s+", "");
            prefix = prefix.replaceAll("(?i)\\s+on Flipkart$", "");
            if (prefix.length() > 3 && !prefix.equalsIgnoreCase("flipkart")) {
                return cleanTitle(prefix);
            }
        }
        return null;
    }

    private String extractImage(Document doc) {
        String image = ExtractorUtils.getMeta(doc, "og:image", null);
        if (image == null || image.isBlank()) {
            image = ExtractorUtils.getMeta(doc, "twitter:image", null);
        }
        if (image == null || image.isBlank()) {
            Element linkImg = doc.selectFirst("link[rel=image_src]");
            if (linkImg != null && linkImg.hasAttr("href")) {
                image = linkImg.attr("href").trim();
            }
        }
        if (image == null || image.isBlank()) {
            Element domImg = doc.selectFirst("img.DByuf4, img._396cs4, img._2r_T1I, img[loading=eager]");
            if (domImg != null && domImg.hasAttr("src")) {
                image = domImg.attr("src").trim();
            }
        }
        return image;
    }

    private String extractDescription(Document doc) {
        String desc = ExtractorUtils.getMeta(doc, "og:description", null);
        if (desc == null || desc.isBlank() || "Saved product from Flipkart".equals(desc)) {
            desc = ExtractorUtils.getMeta(doc, "Description", null);
        }
        if (desc == null || desc.isBlank() || "Saved product from Flipkart".equals(desc)) {
            desc = ExtractorUtils.getMeta(doc, "description", null);
        }
        return desc;
    }

    private String extractTitleFromSlug(String url) {
        try {
            Matcher m = SLUG_PATTERN.matcher(url);
            if (m.find()) {
                String slug = m.group(1);
                // slug is like "apple-iphone-15-black-128-gb"
                String[] words = slug.split("-");
                StringBuilder sb = new StringBuilder();
                for (String w : words) {
                    if (!w.isBlank()) {
                        sb.append(Character.toUpperCase(w.charAt(0)))
                          .append(w.substring(1))
                          .append(" ");
                    }
                }
                return sb.toString().trim();
            }
        } catch (Exception ignored) {}
        return null;
    }

    private String extractCleanUrl(String input) {
        if (input == null || input.isBlank()) return "";
        Matcher m = URL_PATTERN.matcher(input);
        if (m.find()) {
            return m.group(0).replaceAll("[\\)\\]\\.,]+$", "").trim();
        }
        return input.trim();
    }
}
