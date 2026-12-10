package com.duffle.service.extractor.platform;

import com.duffle.service.extractor.ExtractorUtils;
import com.duffle.service.extractor.MetadataExtractor;
import com.duffle.model.Platform;
import com.duffle.dto.ParsePreviewResponse;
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
public class AmazonMetadataExtractor implements MetadataExtractor {

    private static final Logger log = LoggerFactory.getLogger(AmazonMetadataExtractor.class);
    private static final Pattern URL_PATTERN = Pattern.compile("https?://\\S+");

    @Override
    public boolean supports(String url) {
        if (url == null) return false;
        String lower = url.toLowerCase();
        return lower.contains("amazon.") || lower.contains("amzn.to") || lower.contains("amzn.in");
    }

    @Override
    public ParsePreviewResponse extract(String rawUrl) {
        String cleanUrl = extractCleanUrl(rawUrl);
        log.info("Processing Amazon URL: {} (raw: {})", cleanUrl, rawUrl);

        // Resolve short links (amzn.to, amzn.in)
        String targetUrl = resolveAmazonUrl(cleanUrl);

        String title = "Amazon Product";
        String author = "Amazon";
        String description = "Saved product from Amazon";
        String thumbnailUrl = "";
        String embedHtml = "";
        String canonicalUrl = targetUrl;

        try {
            // log.debug("Fetching Amazon metadata for {}", targetUrl);
            log.info("Fetching Amazon metadata for {}", targetUrl);
            Document doc = Jsoup.connect(targetUrl)
                    .userAgent(ExtractorUtils.USER_AGENT_BROWSER)
                    .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                    .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8")
                    .header("Accept-Language", "en-US,en;q=0.9")
                    .ignoreContentType(true)
                    .followRedirects(true)
                    .get();

            // Extract canonical URL
            String ogUrl = ExtractorUtils.getMeta(doc, "og:url", null);
            if (ogUrl != null && !ogUrl.isBlank()) {
                canonicalUrl = ogUrl.trim();
            }

            // Extract title
            Element titleEl = doc.selectFirst("#productTitle, #title");
            if (titleEl != null && !titleEl.text().isBlank()) {
                title = titleEl.text().trim();
            } else {
                title = ExtractorUtils.getMeta(doc, "og:title", title);
                if ("Amazon Product".equals(title) && doc.title() != null && !doc.title().isBlank()) {
                    title = doc.title().trim();
                }
            }

            // Clean title
            title = title.replaceAll("(?i)\\s*:\\s*Amazon\\.[a-z.]+$", "").trim();

            // Extract image / thumbnail
            Element imgEl = doc.selectFirst("#landingImage, #imgBlkFront, #main-image, img.a-dynamic-image");
            if (imgEl != null && imgEl.hasAttr("src") && !imgEl.attr("src").isBlank()) {
                thumbnailUrl = imgEl.attr("src").trim();
            } else {
                thumbnailUrl = ExtractorUtils.getMeta(doc, "og:image", thumbnailUrl);
            }

            // Extract description
            description = ExtractorUtils.getMeta(doc, "og:description", description);
            if ("Saved product from Amazon".equals(description)) {
                description = ExtractorUtils.getMeta(doc, "description", description);
            }

        } catch (Exception e) {
            log.warn("Amazon metadata extraction failed for {}: {}", targetUrl, e.getMessage());
        }

        return new ParsePreviewResponse(canonicalUrl, Platform.AMAZON, title, author, description, thumbnailUrl, embedHtml);
    }

    private String resolveAmazonUrl(String url) {
        String u = url.trim();
        if (u.contains("amzn.to/") || u.contains("amzn.in/")) {
            try {
                Connection.Response resp = Jsoup.connect(u)
                        .userAgent(ExtractorUtils.USER_AGENT_BROWSER)
                        .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                        .ignoreContentType(true)
                        .followRedirects(true)
                        .execute();
                String finalUrl = resp.url().toString();
                if (finalUrl != null && !finalUrl.isBlank()) {
                    return finalUrl;
                }
            } catch (Exception e) {
                log.warn("Failed resolving Amazon short link {}: {}", u, e.getMessage());
            }
        }
        return u;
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
