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

import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class TwitterMetadataExtractor implements MetadataExtractor {

    private static final Logger log = LoggerFactory.getLogger(TwitterMetadataExtractor.class);

    private static final Pattern TWITTER_PATTERN = Pattern.compile(
            "https?://(?:www\\.)?(?:twitter\\.com|x\\.com)/([a-zA-Z0-9_]+)/status/(\\d+)"
    );

    @Override
    public boolean supports(String url) {
        if (url == null) return false;
        String lower = url.toLowerCase();
        return lower.contains("twitter.com") || lower.contains("x.com");
    }

    @Override
    public ParsePreviewResponse extract(String url) {
        Matcher matcher = TWITTER_PATTERN.matcher(url);
        String authorHandle = matcher.find() ? "@" + matcher.group(1) : "Twitter / X";

        String title = "Post by " + authorHandle;
        String description = "View tweet on Twitter / X";
        String thumbnailUrl = "https://abs.twimg.com/favicons/twitter.3.ico";
        String embedHtml = "<blockquote class=\"twitter-tweet\"><a href=\"" + url + "\"></a></blockquote>";

        try {
            // log.debug("Fetching Twitter OpenGraph metadata for {}", url);
            log.info("Fetching Twitter OpenGraph metadata for {}", url);
            Document ogDoc = Jsoup.connect(url)
                    .userAgent(ExtractorUtils.USER_AGENT_BROWSER)
                    .timeout(4000)
                    .get();

            title = ExtractorUtils.getMeta(ogDoc, "og:title", title);
            description = ExtractorUtils.getMeta(ogDoc, "og:description", description);
            thumbnailUrl = ExtractorUtils.getMeta(ogDoc, "og:image", thumbnailUrl);
        } catch (Exception e) {
            log.warn("Twitter metadata extraction failed for {}: {}", url, e.getMessage());
        }

        return new ParsePreviewResponse(url, Platform.TWITTER, title, authorHandle, description, thumbnailUrl, embedHtml);
    }
}
