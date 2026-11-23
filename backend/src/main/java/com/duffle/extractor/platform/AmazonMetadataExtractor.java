package com.duffle.extractor.platform;

import com.duffle.extractor.ExtractorUtils;
import com.duffle.extractor.MetadataExtractor;
import com.duffle.post.Platform;
import com.duffle.post.dto.ParsePreviewResponse;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class AmazonMetadataExtractor implements MetadataExtractor {

    private static final Logger log = LoggerFactory.getLogger(AmazonMetadataExtractor.class);

    @Override
    public boolean supports(String url) {
        if (url == null) return false;
        String lower = url.toLowerCase();
        return lower.contains("amazon.") || lower.contains("amzn.to") || lower.contains("amzn.in");
    }

    @Override
    public ParsePreviewResponse extract(String url) {
        String title = "Amazon Product";
        String author = "Amazon";
        String description = "Saved product from Amazon";
        String thumbnailUrl = "";
        String embedHtml = "";

        try {
            log.debug("Fetching Amazon metadata for {}", url);
            Document doc = Jsoup.connect(url)
                    .userAgent(ExtractorUtils.USER_AGENT_BROWSER)
                    .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                    .followRedirects(true)
                    .get();

            // Extract title
            Element titleEl = doc.selectFirst("#productTitle");
            if (titleEl != null && !titleEl.text().isBlank()) {
                title = titleEl.text().trim();
            } else {
                title = ExtractorUtils.getMeta(doc, "og:title", title);
                if ("Amazon Product".equals(title) && doc.title() != null && !doc.title().isBlank()) {
                    title = doc.title().trim();
                }
            }

            // Extract image / thumbnail
            Element imgEl = doc.selectFirst("#landingImage, #imgBlkFront, #main-image");
            if (imgEl != null && imgEl.hasAttr("src")) {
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
            log.warn("Amazon metadata extraction failed for {}: {}", url, e.getMessage());
        }

        return new ParsePreviewResponse(url, Platform.AMAZON, title, author, description, thumbnailUrl, embedHtml);
    }
}
