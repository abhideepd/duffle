package com.duffle.service.extractor;

import com.duffle.dto.ParsePreviewResponse;

/**
 * Strategy interface for extracting rich link previews and metadata from various web platforms.
 * Implementing classes can be registered as Spring @Component beans and will automatically be
 * discovered by MetadataExtractorService based on URL matching.
 */
public interface MetadataExtractor {

    /**
     * Checks if this extractor supports the given URL.
     *
     * @param url the normalized URL to inspect
     * @return true if this extractor can process the URL, false otherwise
     */
    boolean supports(String url);

    /**
     * Extracts title, author, description, thumbnail, and optional embed HTML from the URL.
     *
     * @param url the URL to extract metadata from
     * @return rich metadata encapsulated in ParsePreviewResponse
     */
    ParsePreviewResponse extract(String url);

    /**
     * Order of execution precedence. Lower values have higher priority.
     * Default is 0. Fallback extractors should use high values (e.g. Integer.MAX_VALUE).
     */
    default int getOrder() {
        return 0;
    }
}
