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
public class InstagramMetadataExtractor implements MetadataExtractor {

    private static final Logger log = LoggerFactory.getLogger(InstagramMetadataExtractor.class);

    @Override
    public boolean supports(String url) {
        if (url == null) return false;
        String lower = url.toLowerCase();
        return lower.contains("instagram.com") || lower.contains("instagr.am");
    }

    @Override
    public ParsePreviewResponse extract(String url) {
        String defaultTitle = url.contains("/reel/") || url.contains("/reels/") ? "Instagram Reel" : "Instagram Post";
        String title = defaultTitle;
        String author = "Instagram";
        String description = "Saved Instagram content";
        String thumbnailUrl = "";
        String embedHtml = "";

        try {
            // log.debug("Fetching Instagram OpenGraph metadata for {}", url);
            log.info("Fetching Instagram OpenGraph metadata for {}", url);
            Document ogDoc = Jsoup.connect(url)
                    .userAgent(ExtractorUtils.USER_AGENT_FACEBOOK)
                    .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                    .get();

            title = ExtractorUtils.getMeta(ogDoc, "og:title", title);
            author = ExtractorUtils.getMeta(ogDoc, "og:site_name", author);
            description = ExtractorUtils.getMeta(ogDoc, "og:description", description);
            thumbnailUrl = ExtractorUtils.getMeta(ogDoc, "og:image", thumbnailUrl);
        } catch (Exception e) {
            log.warn("Instagram metadata extraction failed ({}), attempting browser fallback for {}", e.getMessage(), url);
            try {
                Document doc = Jsoup.connect(url)
                        .userAgent(ExtractorUtils.USER_AGENT_BROWSER)
                        .timeout(4000)
                        .get();
                title = ExtractorUtils.getMeta(doc, "og:title", title);
                author = ExtractorUtils.getMeta(doc, "og:site_name", author);
                description = ExtractorUtils.getMeta(doc, "og:description", description);
                thumbnailUrl = ExtractorUtils.getMeta(doc, "og:image", thumbnailUrl);
            } catch (Exception ex) {
                log.warn("Instagram fallback extraction also failed: {}", ex.getMessage());
            }
        }

        return new ParsePreviewResponse(url, Platform.INSTAGRAM, title, author, description, thumbnailUrl, embedHtml);
    }
}
