package com.duffle.extractor.platform;

import com.duffle.extractor.ExtractorUtils;
import com.duffle.extractor.MetadataExtractor;
import com.duffle.post.Platform;
import com.duffle.post.dto.ParsePreviewResponse;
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

        // 1. Resolve mobile short links and mobile deep links into canonical web URLs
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

        // 3. Fallback: If title is still default, try extracting product name from URL slug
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
     * Resolves Flipkart mobile deep links and short links into standard web URLs.
     */
    private String resolveFlipkartUrl(String url) {
        String u = url.trim();

        // Direct rewrite: mobile deep link (dl.flipkart.com/dl/...) -> desktop web (www.flipkart.com/...)
        if (u.contains("dl.flipkart.com/dl/")) {
            return u.replace("dl.flipkart.com/dl/", "www.flipkart.com/");
        }

        // Direct rewrite: mobile web (m.flipkart.com/...) -> desktop web (www.flipkart.com/...)
        if (u.contains("m.flipkart.com/")) {
            return u.replace("m.flipkart.com/", "www.flipkart.com/");
        }

        // Short link resolution (dl.flipkart.com/s/..., fkrt.it/..., fkrt.co/...)
        if (u.contains("dl.flipkart.com/s/") || u.contains("fkrt.it/") || u.contains("fkrt.co/")) {
            try {
                log.debug("Resolving Flipkart short link: {}", u);
                Connection.Response resp = Jsoup.connect(u)
                        .userAgent(ExtractorUtils.USER_AGENT_BROWSER)
                        .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                        .ignoreContentType(true)
                        .followRedirects(true)
                        .execute();

                String finalUrl = resp.url().toString();
                if (finalUrl != null && !finalUrl.isBlank() && !finalUrl.equals(u)) {
                    log.debug("Short link resolved via redirects to: {}", finalUrl);
                    if (finalUrl.contains("dl.flipkart.com/dl/")) {
                        finalUrl = finalUrl.replace("dl.flipkart.com/dl/", "www.flipkart.com/");
                    }
                    return finalUrl;
                }

                // If dl.flipkart.com returned a 301 JSON payload
                String body = resp.body();
                if (body != null && body.contains("redirectUrl")) {
                    try {
                        JsonNode node = objectMapper.readTree(body);
                        String redirectUrl = node.path("RESPONSE").path("redirectUrl").asText(null);
                        if (redirectUrl != null && !redirectUrl.isBlank()) {
                            log.debug("Found redirectUrl in JSON response: {}", redirectUrl);
                            if (redirectUrl.contains("dl.flipkart.com/dl/")) {
                                redirectUrl = redirectUrl.replace("dl.flipkart.com/dl/", "www.flipkart.com/");
                            }
                            return redirectUrl;
                        }
                    } catch (Exception ex) {
                        log.debug("Could not parse JSON redirectUrl: {}", ex.getMessage());
                    }
                }
            } catch (Exception e) {
                log.warn("Failed resolving Flipkart short link {}: {}", u, e.getMessage());
            }
        }

        return u;
    }

    private Document fetchDocument(String url, String userAgent) throws Exception {
        return Jsoup.connect(url)
                .userAgent(userAgent)
                .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8")
                .header("Accept-Language", "en-US,en;q=0.9")
                .ignoreContentType(true)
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
        String t = raw.trim();
        // Remove common Flipkart title suffixes
        t = t.replaceAll("(?i)\\s*\\|\\s*Flipkart\\.com$", "");
        t = t.replaceAll("(?i)\\s*\\|\\s*Flipkart$", "");
        t = t.replaceAll("(?i)\\s*-\\s*Flipkart\\.com$", "");
        t = t.replaceAll("(?i)\\s*at\\s+Best\\s+Price\\s+in\\s+India.*$", "");
        t = ExtractorUtils.stripQuotes(t);
        return t;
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
