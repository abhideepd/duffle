package com.duffle.post;

import com.duffle.post.dto.ParsePreviewResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.jsoup.Connection;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class MetadataExtractorService {

    private static final Logger log = LoggerFactory.getLogger(MetadataExtractorService.class);

    private static final Pattern YOUTUBE_PATTERN = Pattern.compile(
            "(?:https?://)?(?:www\\.)?(?:youtube\\.com/(?:watch\\?v=|shorts/|embed/)|youtu\\.be/)([a-zA-Z0-9_-]{11})"
    );

    private static final Pattern TWITTER_PATTERN = Pattern.compile(
            "https?://(?:www\\.)?(?:twitter\\.com|x\\.com)/([a-zA-Z0-9_]+)/status/(\\d+)"
    );

    private static final Pattern SUBREDDIT_PATTERN = Pattern.compile(
            "/r/([a-zA-Z0-9_]+)"
    );

    private static final Pattern REDDIT_POSTED_BY_PATTERN = Pattern.compile(
            "Posted by (?:u/)?([a-zA-Z0-9_-]+)"
    );

    private final ObjectMapper objectMapper;

    public MetadataExtractorService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    public ParsePreviewResponse extract(String rawUrl) {
        String url = rawUrl.trim();
        log.info("Extracting metadata for URL: {}", url);

        if (url.contains("youtube.com") || url.contains("youtu.be")) {
            log.debug("Detected YOUTUBE platform for URL: {}", url);
            return extractYouTube(url);
        } else if (url.contains("twitter.com") || url.contains("x.com")) {
            log.debug("Detected TWITTER platform for URL: {}", url);
            return extractTwitter(url);
        } else if (url.contains("reddit.com") || url.contains("redd.it")) {
            log.debug("Detected REDDIT platform for URL: {}", url);
            return extractReddit(url);
        } else if (url.contains("facebook.com") || url.contains("fb.watch") || url.contains("fb.com")) {
            log.debug("Detected FACEBOOK platform for URL: {}", url);
            return extractFacebook(url);
        } else if (url.contains("instagram.com") || url.contains("instagr.am")) {
            log.debug("Detected INSTAGRAM platform for URL: {}", url);
            return extractInstagram(url);
        } else {
            log.debug("Detected GENERIC platform for URL: {}", url);
            return extractGeneric(url);
        }
    }

    private ParsePreviewResponse extractYouTube(String url) {
        Matcher matcher = YOUTUBE_PATTERN.matcher(url);
        String videoId = matcher.find() ? matcher.group(1) : null;

        String title = "YouTube Video";
        String author = "YouTube Channel";
        String description = "YouTube video clip";
        String thumbnailUrl = videoId != null ? "https://img.youtube.com/vi/" + videoId + "/hqdefault.jpg" : "";
        String embedHtml = videoId != null ? 
            "<iframe width=\"100%\" height=\"315\" src=\"https://www.youtube.com/embed/" + videoId + "\" frameborder=\"0\" allowfullscreen></iframe>" : "";

        try {
            log.debug("Fetching YouTube oEmbed metadata for videoId={}", videoId);
            Document doc = Jsoup.connect("https://www.youtube.com/oembed?url=" + url + "&format=json")
                    .ignoreContentType(true)
                    .timeout(4000)
                    .get();
            String jsonStr = doc.text();

            JsonNode jsonNode = objectMapper.readTree(jsonStr);
            if (jsonNode.hasNonNull("title")) title = jsonNode.get("title").asText();
            if (jsonNode.hasNonNull("author_name")) author = jsonNode.get("author_name").asText();
            if (jsonNode.hasNonNull("thumbnail_url")) thumbnailUrl = jsonNode.get("thumbnail_url").asText();
            log.debug("Successfully retrieved YouTube oEmbed: title='{}', author='{}'", title, author);
        } catch (Exception e) {
            log.warn("YouTube oEmbed fetch failed ({}), attempting OpenGraph fallback for {}", e.getMessage(), url);
            try {
                Document ogDoc = Jsoup.connect(url).userAgent("Mozilla/5.0").timeout(3000).get();
                title = getMeta(ogDoc, "og:title", title);
                author = getMeta(ogDoc, "og:site_name", author);
                description = getMeta(ogDoc, "og:description", description);
                thumbnailUrl = getMeta(ogDoc, "og:image", thumbnailUrl);
            } catch (Exception ex) {
                log.warn("YouTube OpenGraph fallback also failed: {}", ex.getMessage());
            }
        }

        return new ParsePreviewResponse(url, Platform.YOUTUBE, title, author, description, thumbnailUrl, embedHtml);
    }

    private ParsePreviewResponse extractTwitter(String url) {
        Matcher matcher = TWITTER_PATTERN.matcher(url);
        String authorHandle = matcher.find() ? "@" + matcher.group(1) : "Twitter / X";

        String title = "Post by " + authorHandle;
        String description = "View tweet on Twitter / X";
        String thumbnailUrl = "https://abs.twimg.com/favicons/twitter.3.ico";
        String embedHtml = "<blockquote class=\"twitter-tweet\"><a href=\"" + url + "\"></a></blockquote>";

        try {
            log.debug("Fetching Twitter OpenGraph metadata for {}", url);
            Document ogDoc = Jsoup.connect(url)
                    .userAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
                    .timeout(4000)
                    .get();

            title = getMeta(ogDoc, "og:title", title);
            description = getMeta(ogDoc, "og:description", description);
            thumbnailUrl = getMeta(ogDoc, "og:image", thumbnailUrl);
        } catch (Exception e) {
            log.warn("Twitter metadata extraction failed for {}: {}", url, e.getMessage());
        }

        return new ParsePreviewResponse(url, Platform.TWITTER, title, authorHandle, description, thumbnailUrl, embedHtml);
    }

    private ParsePreviewResponse extractReddit(String url) {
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
            log.debug("Fetching Reddit OpenGraph metadata for {}", inputUrl);
            Connection.Response resp = Jsoup.connect(inputUrl)
                    .userAgent("Twitterbot/1.0")
                    .followRedirects(true)
                    .timeout(5000)
                    .execute();
            canonicalUrl = resp.url().toString();
            ogDoc = resp.parse();
        } catch (Exception e) {
            log.warn("Reddit primary extraction with Twitterbot failed for {}: {}, trying Slackbot fallback", inputUrl, e.getMessage());
            try {
                Connection.Response resp = Jsoup.connect(inputUrl)
                        .userAgent("Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)")
                        .followRedirects(true)
                        .timeout(5000)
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
            String ogImage = getMeta(ogDoc, "og:image", null);
            if (ogImage == null || ogImage.isBlank()) {
                ogImage = getMeta(ogDoc, "twitter:image", null);
            }
            if (ogImage != null && !ogImage.isBlank()) {
                thumbnailUrl = ogImage.trim();
            }

            // Extract description
            String ogDesc = getMeta(ogDoc, "og:description", null);
            if (ogDesc == null || ogDesc.isBlank()) {
                ogDesc = getMeta(ogDoc, "twitter:description", null);
            }
            if (ogDesc != null && !ogDesc.isBlank()) {
                description = ogDesc.trim();
            }

            // Extract & clean title
            String ogTitle = getMeta(ogDoc, "og:title", null);
            if (ogTitle == null || ogTitle.isBlank()) {
                ogTitle = getMeta(ogDoc, "twitter:title", null);
            }
            String cleanedTitle = cleanRedditTitle(ogTitle, subreddit);
            if (cleanedTitle == null) {
                String altTitle = getMeta(ogDoc, "og:image:alt", null);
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
                log.debug("Fetching Reddit oEmbed for canonical URL: {}", canonicalUrl);
                Document oembedDoc = Jsoup.connect(oembedUrl)
                        .ignoreContentType(true)
                        .userAgent("Twitterbot/1.0")
                        .timeout(4000)
                        .get();

                JsonNode json = objectMapper.readTree(oembedDoc.text());

                String oembedTitle = json.path("title").asText(null);
                if (oembedTitle != null && !oembedTitle.isBlank() && !"[deleted by user]".equalsIgnoreCase(oembedTitle.trim())) {
                    title = stripQuotes(oembedTitle.trim());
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
                log.debug("Reddit oEmbed lookup skipped or failed for {}: {}", canonicalUrl, e.getMessage());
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

    private ParsePreviewResponse extractFacebook(String url) {
        String defaultTitle = url.contains("/reel/") ? "Facebook Reel" : "Facebook Post";
        String title = defaultTitle;
        String author = "Facebook";
        String description = "Saved Facebook content";
        String thumbnailUrl = "";
        String embedHtml = "";

        try {
            log.debug("Fetching Facebook OpenGraph metadata for {}", url);
            Document ogDoc = Jsoup.connect(url)
                    .userAgent("facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)")
                    .timeout(5000)
                    .get();

            title = getMeta(ogDoc, "og:title", title);
            author = getMeta(ogDoc, "og:site_name", author);
            description = getMeta(ogDoc, "og:description", description);
            thumbnailUrl = getMeta(ogDoc, "og:image", thumbnailUrl);
        } catch (Exception e) {
            log.warn("Facebook metadata extraction failed ({}), attempting Mozilla/5.0 fallback for {}", e.getMessage(), url);
            try {
                Document doc = Jsoup.connect(url).userAgent("Mozilla/5.0").timeout(4000).get();
                title = getMeta(doc, "og:title", title);
                author = getMeta(doc, "og:site_name", author);
                description = getMeta(doc, "og:description", description);
                thumbnailUrl = getMeta(doc, "og:image", thumbnailUrl);
            } catch (Exception ex) {
                log.warn("Facebook fallback extraction also failed: {}", ex.getMessage());
            }
        }

        return new ParsePreviewResponse(url, Platform.FACEBOOK, title, author, description, thumbnailUrl, embedHtml);
    }

    private ParsePreviewResponse extractInstagram(String url) {
        String defaultTitle = url.contains("/reel/") || url.contains("/reels/") ? "Instagram Reel" : "Instagram Post";
        String title = defaultTitle;
        String author = "Instagram";
        String description = "Saved Instagram content";
        String thumbnailUrl = "";
        String embedHtml = "";

        try {
            log.debug("Fetching Instagram OpenGraph metadata for {}", url);
            Document ogDoc = Jsoup.connect(url)
                    .userAgent("facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)")
                    .timeout(5000)
                    .get();

            title = getMeta(ogDoc, "og:title", title);
            author = getMeta(ogDoc, "og:site_name", author);
            description = getMeta(ogDoc, "og:description", description);
            thumbnailUrl = getMeta(ogDoc, "og:image", thumbnailUrl);
        } catch (Exception e) {
            log.warn("Instagram metadata extraction failed ({}), attempting Mozilla/5.0 fallback for {}", e.getMessage(), url);
            try {
                Document doc = Jsoup.connect(url).userAgent("Mozilla/5.0").timeout(4000).get();
                title = getMeta(doc, "og:title", title);
                author = getMeta(doc, "og:site_name", author);
                description = getMeta(doc, "og:description", description);
                thumbnailUrl = getMeta(doc, "og:image", thumbnailUrl);
            } catch (Exception ex) {
                log.warn("Instagram fallback extraction also failed: {}", ex.getMessage());
            }
        }

        return new ParsePreviewResponse(url, Platform.INSTAGRAM, title, author, description, thumbnailUrl, embedHtml);
    }

    private ParsePreviewResponse extractGeneric(String url) {
        String title = "Saved Link";
        String author = getDomain(url);
        String description = "Saved web bookmark";
        String thumbnailUrl = "";
        String embedHtml = "";

        try {
            log.debug("Fetching Generic OpenGraph metadata for {}", url);
            Document doc = Jsoup.connect(url).userAgent("Mozilla/5.0").timeout(4000).get();
            title = doc.title();
            title = getMeta(doc, "og:title", title);
            description = getMeta(doc, "og:description", description);
            thumbnailUrl = getMeta(doc, "og:image", thumbnailUrl);
        } catch (Exception e) {
            log.warn("Generic web metadata extraction failed for {}: {}", url, e.getMessage());
        }

        return new ParsePreviewResponse(url, Platform.OTHER, title, author, description, thumbnailUrl, embedHtml);
    }

    private String getMeta(Document doc, String property, String defaultValue) {
        org.jsoup.nodes.Element el = doc.selectFirst("meta[property=" + property + "]");
        if (el == null) {
            el = doc.selectFirst("meta[name=" + property + "]");
        }
        if (el != null && el.hasAttr("content") && !el.attr("content").isBlank()) {
            return el.attr("content");
        }
        return defaultValue;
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

        t = stripQuotes(t);
        return t.isBlank() ? null : t;
    }

    private String stripQuotes(String s) {
        if (s == null) return null;
        String trimmed = s.trim();
        if ((trimmed.startsWith("\"") && trimmed.endsWith("\"")) ||
            (trimmed.startsWith("“") && trimmed.endsWith("”")) ||
            (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
            if (trimmed.length() >= 2) {
                trimmed = trimmed.substring(1, trimmed.length() - 1).trim();
            }
        }
        return trimmed;
    }

    private String extractJsonField(String json, String key) {
        String pattern = "\"" + key + "\":\\s*\"(.*?)\"";
        Matcher matcher = Pattern.compile(pattern).matcher(json);
        return matcher.find() ? matcher.group(1).replace("\\\"", "\"") : null;
    }

    private String getDomain(String url) {
        try {
            URI uri = new URI(url);
            String domain = uri.getHost();
            return domain != null ? domain.startsWith("www.") ? domain.substring(4) : domain : url;
        } catch (Exception e) {
            return url;
        }
    }
}

