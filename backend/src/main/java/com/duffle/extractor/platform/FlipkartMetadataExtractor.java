package com.duffle.extractor.platform;

import com.duffle.extractor.ExtractorUtils;
import com.duffle.extractor.MetadataExtractor;
import com.duffle.post.Platform;
import com.duffle.post.dto.ParsePreviewResponse;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class FlipkartMetadataExtractor implements MetadataExtractor {

    private static final Logger log = LoggerFactory.getLogger(FlipkartMetadataExtractor.class);

    @Override
    public boolean supports(String url) {
        if (url == null) return false;
        String lower = url.toLowerCase();
        return lower.contains("flipkart.com") || lower.contains("dl.flipkart.com") ||
               lower.contains("fkrt.it") || lower.contains("fkrt.co");
    }

    @Override
    public ParsePreviewResponse extract(String url) {
        String title = "Flipkart Product";
        String author = "Flipkart";
        String description = "Saved product from Flipkart";
        String thumbnailUrl = "";
        String embedHtml = "";

        try {
            log.debug("Fetching Flipkart metadata for {}", url);
            Document doc = Jsoup.connect(url)
                    .userAgent(ExtractorUtils.USER_AGENT_BROWSER)
                    .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                    .followRedirects(true)
                    .get();

            // Extract title
            title = ExtractorUtils.getMeta(doc, "og:title", title);
            if ("Flipkart Product".equals(title) && doc.title() != null && !doc.title().isBlank()) {
                title = doc.title().trim();
            }

            // Extract image / thumbnail
            thumbnailUrl = ExtractorUtils.getMeta(doc, "og:image", thumbnailUrl);
            if (thumbnailUrl.isBlank()) {
                thumbnailUrl = ExtractorUtils.getMeta(doc, "twitter:image", thumbnailUrl);
            }

            // Extract description
            description = ExtractorUtils.getMeta(doc, "og:description", description);
            if ("Saved product from Flipkart".equals(description)) {
                description = ExtractorUtils.getMeta(doc, "description", description);
            }

        } catch (Exception e) {
            log.warn("Flipkart metadata extraction failed for {}: {}", url, e.getMessage());
        }

        return new ParsePreviewResponse(url, Platform.FLIPKART, title, author, description, thumbnailUrl, embedHtml);
    }
}
