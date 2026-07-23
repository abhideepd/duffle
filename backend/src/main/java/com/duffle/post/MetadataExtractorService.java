package com.duffle.post;

import com.duffle.post.dto.ParsePreviewResponse;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class MetadataExtractorService {

    private static final Pattern YOUTUBE_PATTERN = Pattern.compile(
            "(?:https?://)?(?:www\\.)?(?:youtube\\.com/(?:watch\\?v=|shorts/|embed/)|youtu\\.be/)([a-zA-Z0-9_-]{11})"
    );

    private static final Pattern TWITTER_PATTERN = Pattern.compile(
            "https?://(?:www\\.)?(?:twitter\\.com|x\\.com)/([a-zA-Z0-9_]+)/status/(\\d+)"
    );

    private static final Pattern REDDIT_PATTERN = Pattern.compile(
            "https?://(?:www\\.)?(?:old\\.)?reddit\\.com/r/([a-zA-Z0-9_]+)/comments/([a-zA-Z0-9_]+)"
    );

    public ParsePreviewResponse extract(String rawUrl) {
        String url = rawUrl.trim();

        if (url.contains("youtube.com") || url.contains("youtu.be")) {
            return extractYouTube(url);
        } else if (url.contains("twitter.com") || url.contains("x.com")) {
            return extractTwitter(url);
        } else if (url.contains("reddit.com") || url.contains("redd.it")) {
            return extractReddit(url);
        } else {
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
            Document doc = Jsoup.connect("https://www.youtube.com/oembed?url=" + url + "&format=json")
                    .ignoreContentType(true)
                    .timeout(4000)
                    .get();
            String jsonStr = doc.text();

            String extractedTitle = extractJsonField(jsonStr, "title");
            if (extractedTitle != null) title = extractedTitle;

            String extractedAuthor = extractJsonField(jsonStr, "author_name");
            if (extractedAuthor != null) author = extractedAuthor;

            String extractedThumb = extractJsonField(jsonStr, "thumbnail_url");
            if (extractedThumb != null) thumbnailUrl = extractedThumb;
        } catch (Exception e) {
            // Fallback to JSoup OG fetch if oEmbed fails
            try {
                Document ogDoc = Jsoup.connect(url).userAgent("Mozilla/5.0").timeout(3000).get();
                title = getMeta(ogDoc, "og:title", title);
                author = getMeta(ogDoc, "og:site_name", author);
                description = getMeta(ogDoc, "og:description", description);
                thumbnailUrl = getMeta(ogDoc, "og:image", thumbnailUrl);
            } catch (Exception ignored) {}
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
            Document ogDoc = Jsoup.connect(url)
                    .userAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
                    .timeout(4000)
                    .get();

            title = getMeta(ogDoc, "og:title", title);
            description = getMeta(ogDoc, "og:description", description);
            thumbnailUrl = getMeta(ogDoc, "og:image", thumbnailUrl);
        } catch (Exception ignored) {}

        return new ParsePreviewResponse(url, Platform.TWITTER, title, authorHandle, description, thumbnailUrl, embedHtml);
    }

    private ParsePreviewResponse extractReddit(String url) {
        Matcher matcher = REDDIT_PATTERN.matcher(url);
        String subreddit = matcher.find() ? "r/" + matcher.group(1) : "Reddit";

        String title = "Reddit Post in " + subreddit;
        String author = subreddit;
        String description = "Reddit discussion thread";
        String thumbnailUrl = "https://www.redditstatic.com/shreddit/assets/favicon/192x192.png";
        String embedHtml = "";

        try {
            // Fetch Reddit page details via OpenGraph / HTML
            Document ogDoc = Jsoup.connect(url)
                    .userAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36")
                    .timeout(4000)
                    .get();

            title = getMeta(ogDoc, "og:title", title);
            description = getMeta(ogDoc, "og:description", description);
            String ogImage = getMeta(ogDoc, "og:image", null);
            if (ogImage != null && !ogImage.isEmpty()) {
                thumbnailUrl = ogImage;
            }
        } catch (Exception ignored) {}

        return new ParsePreviewResponse(url, Platform.REDDIT, title, author, description, thumbnailUrl, embedHtml);
    }

    private ParsePreviewResponse extractGeneric(String url) {
        String title = "Saved Link";
        String author = getDomain(url);
        String description = "Saved web bookmark";
        String thumbnailUrl = "";
        String embedHtml = "";

        try {
            Document doc = Jsoup.connect(url).userAgent("Mozilla/5.0").timeout(4000).get();
            title = doc.title();
            title = getMeta(doc, "og:title", title);
            description = getMeta(doc, "og:description", description);
            thumbnailUrl = getMeta(doc, "og:image", thumbnailUrl);
        } catch (Exception ignored) {}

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
