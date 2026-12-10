package com.duffle.service.extractor;

import com.duffle.service.extractor.platform.GenericMetadataExtractor;
import com.duffle.dto.ParsePreviewResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;

/**
 * Orchestrator service that delegates URL metadata extraction to the appropriate
 * modular MetadataExtractor strategy.
 */
@Service
public class MetadataExtractorService {

    private static final Logger log = LoggerFactory.getLogger(MetadataExtractorService.class);

    private final List<MetadataExtractor> extractors;
    private final MetadataExtractor fallbackExtractor;

    public MetadataExtractorService(List<MetadataExtractor> extractorBeans) {
        // Collect specific extractors sorted by priority order
        this.extractors = extractorBeans.stream()
                .filter(e -> !(e instanceof GenericMetadataExtractor))
                .sorted(Comparator.comparingInt(MetadataExtractor::getOrder))
                .toList();

        // Identify generic fallback extractor
        this.fallbackExtractor = extractorBeans.stream()
                .filter(e -> e instanceof GenericMetadataExtractor)
                .findFirst()
                .orElseGet(GenericMetadataExtractor::new);

        log.info("Initialized MetadataExtractorService with {} modular extractors and fallback {}",
                extractors.size(), fallbackExtractor.getClass().getSimpleName());
    }

    /**
     * Extracts rich metadata for a given URL by finding a matching extractor,
     * or delegating to the fallback extractor.
     *
     * @param rawUrl the URL to extract metadata for
     * @return rich post preview metadata
     */
    public ParsePreviewResponse extract(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            throw new IllegalArgumentException("URL cannot be empty");
        }
        String url = rawUrl.trim();
        log.info("Extracting metadata for URL: {}", url);

        for (MetadataExtractor extractor : extractors) {
            if (extractor.supports(url)) {
                // log.debug("Delegating to extractor: {} for URL: {}", extractor.getClass().getSimpleName(), url);
                log.info("Delegating to extractor: {} for URL: {}", extractor.getClass().getSimpleName(), url);
                try {
                    ParsePreviewResponse response = extractor.extract(url);
                    if (response != null) {
                        return response;
                    }
                } catch (Exception e) {
                    log.warn("Extractor {} failed for URL {}: {}. Attempting fallback.",
                            extractor.getClass().getSimpleName(), url, e.getMessage());
                }
            }
        }

        // log.debug("No platform extractor handled URL, using fallback: {}", url);
        log.info("No platform extractor handled URL, using fallback: {}", url);
        return fallbackExtractor.extract(url);
    }
}
