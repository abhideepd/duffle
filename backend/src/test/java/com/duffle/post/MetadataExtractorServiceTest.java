package com.duffle.post;

import com.duffle.post.dto.ParsePreviewResponse;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

public class MetadataExtractorServiceTest {

    private final MetadataExtractorService extractor = new MetadataExtractorService();

    @Test
    void testExtractYouTubeMetadata() {
        String url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
        ParsePreviewResponse response = extractor.extract(url);

        assertNotNull(response);
        assertEquals(Platform.YOUTUBE, response.getPlatform());
        assertTrue(response.getThumbnailUrl().contains("dQw4w9WgXcQ"));
        assertTrue(response.getContentHtml().contains("iframe"));
    }

    @Test
    void testExtractTwitterMetadata() {
        String url = "https://twitter.com/jack/status/20";
        ParsePreviewResponse response = extractor.extract(url);

        assertNotNull(response);
        assertEquals(Platform.TWITTER, response.getPlatform());
    }

    @Test
    void testExtractRedditMetadata() {
        String url = "https://www.reddit.com/r/java/comments/18xyz/spring_boot_3/";
        ParsePreviewResponse response = extractor.extract(url);

        assertNotNull(response);
        assertEquals(Platform.REDDIT, response.getPlatform());
    }

    @Test
    void testExtractGenericOtherMetadata() {
        String url = "https://github.com/spring-projects/spring-boot";
        ParsePreviewResponse response = extractor.extract(url);

        assertNotNull(response);
        assertEquals(Platform.OTHER, response.getPlatform());
    }
}
