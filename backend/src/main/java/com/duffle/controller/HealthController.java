package com.duffle.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.lang.management.ManagementFactory;
import java.sql.Connection;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
public class HealthController {

    private static final Logger log = LoggerFactory.getLogger(HealthController.class);

    private final DataSource dataSource;

    public HealthController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @GetMapping({"/api/health", "/health"})
    public ResponseEntity<Map<String, Object>> healthCheck() {
        log.info("Received request for health check endpoint (/api/health)");
        Map<String, Object> health = new LinkedHashMap<>();
        health.put("status", "UP");
        health.put("app", "Duffle");
        health.put("timestamp", Instant.now().toString());

        long uptimeMs = ManagementFactory.getRuntimeMXBean().getUptime();
        health.put("uptimeSeconds", uptimeMs / 1000);

        // Check database connectivity
        try (Connection conn = dataSource.getConnection()) {
            boolean dbValid = conn.isValid(1);
            java.sql.DatabaseMetaData metaData = conn.getMetaData();
            String dbProduct = metaData.getDatabaseProductName();
            String dbVersion = metaData.getDatabaseProductVersion();
            String dbUrl = metaData.getURL();
            String dbUser = metaData.getUserName();

            health.put("database", dbValid ? "UP" : "DOWN");
            health.put("databaseProduct", dbProduct);
            health.put("databaseVersion", dbVersion);
            health.put("databaseUrl", dbUrl);
            health.put("databaseUser", dbUser);

            // log.info("Database connectivity check: {}", dbValid ? "UP (valid)" : "DOWN (invalid)");
            log.info("🗄️ Database Check: status={}, product='{}', version='{}', url='{}', user='{}'", 
                    dbValid ? "UP (valid)" : "DOWN (invalid)", dbProduct, dbVersion, dbUrl, dbUser);
        } catch (Exception e) {
            log.warn("Database health check failed: {}", e.getMessage());
            health.put("database", "DOWN");
            health.put("databaseError", e.getMessage());
        }

        Runtime runtime = Runtime.getRuntime();
        long totalMemory = runtime.totalMemory() / (1024 * 1024);
        long freeMemory = runtime.freeMemory() / (1024 * 1024);
        long usedMemory = totalMemory - freeMemory;
        Map<String, Object> memory = new LinkedHashMap<>();
        memory.put("usedMB", usedMemory);
        memory.put("totalMB", totalMemory);
        memory.put("freeMB", freeMemory);
        health.put("memory", memory);

        log.info("Health check complete: status=UP, uptime={}s, memoryUsed={}MB/{}MB", uptimeMs / 1000, usedMemory, totalMemory);
        return ResponseEntity.ok(health);
    }
}
