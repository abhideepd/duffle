package com.duffle.service.extractor.platform;

import com.duffle.service.extractor.ExtractorUtils;
import com.duffle.service.extractor.MetadataExtractor;
import com.duffle.model.Platform;
import com.duffle.dto.ParsePreviewResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class YouTubeMetadataExtractor implements MetadataExtractor {

    private static final Logger log = LoggerFactory.getLogger(YouTubeMetadataExtractor.class);

    private static final Pattern YOUTUBE_PATTERN = Pattern.compile(
            "(?:https?://)?(?:www\\.)?(?:youtube\\.com/(?:watch\\?v=|shorts/|embed/)|youtu\\.be/)([a-zA-Z0-9_-]{11})"
    );

    private final ObjectMapper objectMapper;

    public YouTubeMetadataExtractor(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    @Override
    public boolean supports(String url) {
        if (url == null) return false;
        String lower = url.toLowerCase();
        return lower.contains("youtube.com") || lower.contains("youtu.be");
    }

    @Override
    public ParsePreviewResponse extract(String url) {
        Matcher matcher = YOUTUBE_PATTERN.matcher(url);
        String videoId = matcher.find() ? matcher.group(1) : null;

        String title = "YouTube Video";
        String author = "YouTube Channel";
        String description = "YouTube video clip";
        String thumbnailUrl = videoId != null ? "https://img.youtube.com/vi/" + videoId + "/hqdefault.jpg" : "";
        String embedHtml = videoId != null ?
                "<iframe width=\"100%\" height=\"315\" src=\"https://www.youtube.com/embed/" + videoId + "\" frameborder=\"0\" allowfullscreen></iframe>" : "";

        try {
            // log.debug("Fetching YouTube oEmbed metadata for videoId={}", videoId);
            log.info("Fetching YouTube oEmbed metadata for videoId={}", videoId);
            Document doc = Jsoup.connect("https://www.youtube.com/oembed?url=" + url + "&format=json")
                    .ignoreContentType(true)
                    .timeout(4000)
                    .get();
            String jsonStr = doc.text();

            JsonNode jsonNode = objectMapper.readTree(jsonStr);
            if (jsonNode.hasNonNull("title")) title = jsonNode.get("title").asText();
            if (jsonNode.hasNonNull("author_name")) author = jsonNode.get("author_name").asText();
            if (jsonNode.hasNonNull("thumbnail_url")) thumbnailUrl = jsonNode.get("thumbnail_url").asText();
            // log.debug("Successfully retrieved YouTube oEmbed: title='{}', author='{}'", title, author);
            log.info("Successfully retrieved YouTube oEmbed: title='{}', author='{}'", title, author);
        } catch (Exception e) {
            log.warn("YouTube oEmbed fetch failed ({}), attempting OpenGraph fallback for {}", e.getMessage(), url);
            try {
                Document ogDoc = Jsoup.connect(url).userAgent(ExtractorUtils.USER_AGENT_BROWSER).timeout(3000).get();
                title = ExtractorUtils.getMeta(ogDoc, "og:title", title);
                author = ExtractorUtils.getMeta(ogDoc, "og:site_name", author);
                description = ExtractorUtils.getMeta(ogDoc, "og:description", description);
                thumbnailUrl = ExtractorUtils.getMeta(ogDoc, "og:image", thumbnailUrl);
            } catch (Exception ex) {
                log.warn("YouTube OpenGraph fallback also failed: {}", ex.getMessage());
            }
        }

        return new ParsePreviewResponse(url, Platform.YOUTUBE, title, author, description, thumbnailUrl, embedHtml);
    }
}
