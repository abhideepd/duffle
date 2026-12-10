package com.duffle.service.extractor;

import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;

import java.net.URI;

/**
 * Shared utility methods and user-agent constants for web metadata extraction.
 */
public final class ExtractorUtils {

    public static final String USER_AGENT_FACEBOOK =
            "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

    public static final String USER_AGENT_TWITTERBOT =
            "Twitterbot/1.0";

    public static final String USER_AGENT_SLACKBOT =
            "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)";

    public static final String USER_AGENT_BROWSER =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

    public static final int DEFAULT_TIMEOUT_MS = 5000;

    private ExtractorUtils() {}

    /**
     * Extracts a meta tag content from a Jsoup Document by checking property first, then name.
     */
    public static String getMeta(Document doc, String property, String defaultValue) {
        if (doc == null) return defaultValue;

        Element el = doc.selectFirst("meta[property=" + property + "]");
        if (el == null) {
            el = doc.selectFirst("meta[name=" + property + "]");
        }
        if (el != null && el.hasAttr("content") && !el.attr("content").isBlank()) {
            return el.attr("content").trim();
        }
        return defaultValue;
    }

    /**
     * Strips leading and trailing quotation marks from a title or text snippet.
     */
    public static String stripQuotes(String s) {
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

    /**
     * Extracts the clean domain host from a URL (e.g. "youtube.com", "reddit.com").
     */
    public static String getDomain(String url) {
        try {
            URI uri = new URI(url);
            String domain = uri.getHost();
            return domain != null ? domain.startsWith("www.") ? domain.substring(4) : domain : url;
        } catch (Exception e) {
            return url;
        }
    }
}
