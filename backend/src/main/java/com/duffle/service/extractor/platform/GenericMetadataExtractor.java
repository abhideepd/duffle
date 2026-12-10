package com.duffle.service.extractor.platform;

import com.duffle.service.extractor.ExtractorUtils;
import com.duffle.service.extractor.MetadataExtractor;
import com.duffle.model.Platform;
import com.duffle.dto.ParsePreviewResponse;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class GenericMetadataExtractor implements MetadataExtractor {

    private static final Logger log = LoggerFactory.getLogger(GenericMetadataExtractor.class);

    @Override
    public boolean supports(String url) {
        // Fallback for any standard web URL
        return true;
    }

    @Override
    public int getOrder() {
        return Integer.MAX_VALUE;
    }

    @Override
    public ParsePreviewResponse extract(String url) {
        String title = "Saved Link";
        String author = ExtractorUtils.getDomain(url);
        String description = "Saved web bookmark";
        String thumbnailUrl = "";
        String embedHtml = "";

        try {
            // log.debug("Fetching Generic OpenGraph metadata for {}", url);
            log.info("Fetching Generic OpenGraph metadata for {}", url);
            Document doc = Jsoup.connect(url)
                    .userAgent(ExtractorUtils.USER_AGENT_BROWSER)
                    .timeout(4000)
                    .get();

            String docTitle = doc.title();
            if (docTitle != null && !docTitle.isBlank()) {
                title = docTitle.trim();
            }

            title = ExtractorUtils.getMeta(doc, "og:title", title);
            description = ExtractorUtils.getMeta(doc, "og:description", description);
            thumbnailUrl = ExtractorUtils.getMeta(doc, "og:image", thumbnailUrl);
        } catch (Exception e) {
            log.warn("Generic web metadata extraction failed for {}: {}", url, e.getMessage());
        }

        return new ParsePreviewResponse(url, Platform.OTHER, title, author, description, thumbnailUrl, embedHtml);
    }
}
