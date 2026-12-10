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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class RedditMetadataExtractor implements MetadataExtractor {

    private static final Logger log = LoggerFactory.getLogger(RedditMetadataExtractor.class);

    private static final Pattern SUBREDDIT_PATTERN = Pattern.compile(
            "/r/([a-zA-Z0-9_]+)"
    );

    private static final Pattern REDDIT_POSTED_BY_PATTERN = Pattern.compile(
            "Posted by (?:u/)?([a-zA-Z0-9_-]+)"
    );

    private final ObjectMapper objectMapper;

    public RedditMetadataExtractor(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    @Override
    public boolean supports(String url) {
        if (url == null) return false;
        String lower = url.toLowerCase();
        return lower.contains("reddit.com") || lower.contains("redd.it");
    }

    @Override
    public ParsePreviewResponse extract(String url) {
        String inputUrl = url.trim();
        Matcher initialSubMatcher = SUBREDDIT_PATTERN.matcher(inputUrl);
        String subreddit = initialSubMatcher.find() ? "r/" + initialSubMatcher.group(1) : "Reddit";

        String title = "Reddit Post in " + subreddit;
        String author = subreddit;
        String description = "Reddit discussion thread";
        String thumbnailUrl = "https://www.redditstatic.com/shreddit/assets/favicon/192x192.png";
        String embedHtml = "";
        String canonicalUrl = inputUrl;

        Document ogDoc = null;
        try {
            // log.debug("Fetching Reddit OpenGraph metadata for {}", inputUrl);
            log.info("Fetching Reddit OpenGraph metadata for {}", inputUrl);
            Connection.Response resp = Jsoup.connect(inputUrl)
                    .userAgent(ExtractorUtils.USER_AGENT_TWITTERBOT)
                    .followRedirects(true)
                    .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                    .execute();
            canonicalUrl = resp.url().toString();
            ogDoc = resp.parse();
        } catch (Exception e) {
            log.warn("Reddit primary extraction with Twitterbot failed for {}: {}, trying Slackbot fallback", inputUrl, e.getMessage());
            try {
                Connection.Response resp = Jsoup.connect(inputUrl)
                        .userAgent(ExtractorUtils.USER_AGENT_SLACKBOT)
                        .followRedirects(true)
                        .timeout(ExtractorUtils.DEFAULT_TIMEOUT_MS)
                        .execute();
                canonicalUrl = resp.url().toString();
                ogDoc = resp.parse();
            } catch (Exception ex) {
                log.warn("Reddit fallback extraction failed for {}: {}", inputUrl, ex.getMessage());
            }
        }

        if (ogDoc != null) {
            // Update subreddit from resolved canonical URL if needed
            Matcher canSubMatcher = SUBREDDIT_PATTERN.matcher(canonicalUrl);
            if (canSubMatcher.find()) {
                subreddit = "r/" + canSubMatcher.group(1);
                if ("Reddit".equals(author)) {
                    author = subreddit;
                }
            }

            // Extract thumbnail
            String ogImage = ExtractorUtils.getMeta(ogDoc, "og:image", null);
            if (ogImage == null || ogImage.isBlank()) {
                ogImage = ExtractorUtils.getMeta(ogDoc, "twitter:image", null);
            }
            if (ogImage != null && !ogImage.isBlank()) {
                thumbnailUrl = ogImage.trim();
            }

            // Extract description
            String ogDesc = ExtractorUtils.getMeta(ogDoc, "og:description", null);
            if (ogDesc == null || ogDesc.isBlank()) {
                ogDesc = ExtractorUtils.getMeta(ogDoc, "twitter:description", null);
            }
            if (ogDesc != null && !ogDesc.isBlank()) {
                description = ogDesc.trim();
            }

            // Extract & clean title
            String ogTitle = ExtractorUtils.getMeta(ogDoc, "og:title", null);
            if (ogTitle == null || ogTitle.isBlank()) {
                ogTitle = ExtractorUtils.getMeta(ogDoc, "twitter:title", null);
            }
            String cleanedTitle = cleanRedditTitle(ogTitle, subreddit);
            if (cleanedTitle == null) {
                String altTitle = ExtractorUtils.getMeta(ogDoc, "og:image:alt", null);
                cleanedTitle = cleanRedditTitle(altTitle, subreddit);
                if (cleanedTitle == null && ogDoc.title() != null) {
                    cleanedTitle = cleanRedditTitle(ogDoc.title(), subreddit);
                }
            }
            if (cleanedTitle != null && !cleanedTitle.isBlank() && !cleanedTitle.equalsIgnoreCase("Reddit")) {
                title = cleanedTitle;
            }

            // Extract author from description if available (e.g. "Posted by rkcr - 2 votes...")
            Matcher authorMatcher = REDDIT_POSTED_BY_PATTERN.matcher(description);
            if (authorMatcher.find()) {
                String username = authorMatcher.group(1).trim();
                author = "u/" + username + (!"Reddit".equals(subreddit) ? " • " + subreddit : "");
            }
        }

        // Try Reddit oEmbed API with canonical URL if it's a post comments URL
        if (canonicalUrl.contains("/comments/")) {
            try {
                String oembedUrl = "https://www.reddit.com/oembed?url=" +
                        URLEncoder.encode(canonicalUrl, StandardCharsets.UTF_8) + "&format=json";
                // log.debug("Fetching Reddit oEmbed for canonical URL: {}", canonicalUrl);
                log.info("Fetching Reddit oEmbed for canonical URL: {}", canonicalUrl);
                Document oembedDoc = Jsoup.connect(oembedUrl)
                        .ignoreContentType(true)
                        .userAgent(ExtractorUtils.USER_AGENT_TWITTERBOT)
                        .timeout(4000)
                        .get();

                JsonNode json = objectMapper.readTree(oembedDoc.text());

                String oembedTitle = json.path("title").asText(null);
                if (oembedTitle != null && !oembedTitle.isBlank() && !"[deleted by user]".equalsIgnoreCase(oembedTitle.trim())) {
                    title = ExtractorUtils.stripQuotes(oembedTitle.trim());
                }

                String authorName = json.path("author_name").asText(null);
                if (authorName != null && !authorName.isBlank()) {
                    author = "u/" + authorName.trim() + (!"Reddit".equals(subreddit) ? " • " + subreddit : "");
                }

                String html = json.path("html").asText(null);
                if (html != null && !html.isBlank()) {
                    embedHtml = html.trim();
                }
            } catch (Exception e) {
                // log.debug("Reddit oEmbed lookup skipped or failed for {}: {}", canonicalUrl, e.getMessage());
                log.info("Reddit oEmbed lookup skipped or failed for {}: {}", canonicalUrl, e.getMessage());
            }
        }

        // Refine description if it was a generic fallback
        if (description.startsWith("Explore this post and more from") || description.equals("Reddit discussion thread")) {
            if (author.startsWith("u/")) {
                description = "Posted by " + author;
            } else if (!"Reddit".equals(subreddit)) {
                description = "Discussion thread in " + subreddit;
            }
        }

        log.info("Reddit extraction result for {}: title='{}', author='{}', thumbnail='{}'", inputUrl, title, author, thumbnailUrl);
        return new ParsePreviewResponse(inputUrl, Platform.REDDIT, title, author, description, thumbnailUrl, embedHtml);
    }

    private String cleanRedditTitle(String rawTitle, String subreddit) {
        if (rawTitle == null || rawTitle.isBlank()) {
            return null;
        }
        String t = rawTitle.trim();

        // Remove prefix: "From the <community> community on Reddit: "
        if (t.startsWith("From the ") && t.contains(" community on Reddit: ")) {
            t = t.substring(t.indexOf(" community on Reddit: ") + " community on Reddit: ".length()).trim();
        } else if (t.startsWith("From the ") && t.contains(" community on Reddit")) {
            return null;
        }

        // Remove prefix: "r/<subname> - "
        if (t.matches("(?i)^r/[a-zA-Z0-9_]+\\s*-\\s*.*")) {
            t = t.replaceFirst("(?i)^r/[a-zA-Z0-9_]+\\s*-\\s*", "").trim();
        }

        // Remove suffix: " : r/<subname>"
        if (t.contains(" : r/")) {
            t = t.substring(0, t.indexOf(" : r/")).trim();
        }

        // Remove suffix: " - Reddit"
        if (t.endsWith(" - Reddit")) {
            t = t.substring(0, t.length() - " - Reddit".length()).trim();
        }

        t = ExtractorUtils.stripQuotes(t);
        return t.isBlank() ? null : t;
    }
}
