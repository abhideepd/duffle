package com.duffle;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;

import javax.sql.DataSource;
import java.awt.Desktop;
import java.net.URI;
import java.sql.Connection;
import java.sql.DatabaseMetaData;

@SpringBootApplication
public class Application {

    private static final Logger log = LoggerFactory.getLogger(Application.class);

    @Value("${server.port:8080}")
    private String serverPort;

    @Value("${server.ssl.enabled:false}")
    private boolean sslEnabled;

    @Value("${app.open-browser:true}")
    private boolean openBrowser;

    public static void main(String[] args) {
        System.setProperty("java.awt.headless", "false");
        SpringApplication.run(Application.class, args);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void logDatabaseDetailsOnStartup(ApplicationReadyEvent event) {
        try {
            DataSource ds = event.getApplicationContext().getBean(DataSource.class);
            try (Connection conn = ds.getConnection()) {
                DatabaseMetaData meta = conn.getMetaData();
                log.info("================================================================================");
                log.info("🗄️  ACTIVE DATABASE CONNECTION ON STARTUP:");
                log.info("   Product : {} ({})", meta.getDatabaseProductName(), meta.getDatabaseProductVersion());
                log.info("   JDBC URL: {}", meta.getURL());
                log.info("   User    : {}", meta.getUserName());
                log.info("   Driver  : {} ({})", meta.getDriverName(), meta.getDriverVersion());
                log.info("================================================================================");
            }
        } catch (Exception e) {
            log.warn("⚠️ Could not extract database metadata on startup: {}", e.getMessage());
        }
    }

    @EventListener(ApplicationReadyEvent.class)
    public void openBrowserOnStartup() {
        if (!openBrowser) {
            log.info("Automatic browser opening is disabled via app.open-browser configuration.");
            return;
        }

        String scheme = sslEnabled ? "https" : "http";
        String appUrl = scheme + "://localhost:" + serverPort;
        log.info("🚀 Duffle Application is ready! Automatically opening frontend at {}", appUrl);

        try {
            if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(new URI(appUrl));
                log.info("Opened default browser via Desktop API.");
            } else {
                openBrowserCrossPlatform(appUrl);
            }
        } catch (Exception e) {
            log.warn("Desktop browse API failed ({}), trying OS fallback...", e.getMessage());
            openBrowserCrossPlatform(appUrl);
        }
    }

    private void openBrowserCrossPlatform(String url) {
        try {
            String os = System.getProperty("os.name", "").toLowerCase();
            Runtime rt = Runtime.getRuntime();

            if (os.contains("mac")) {
                rt.exec(new String[]{"open", url});
                log.info("Opened browser via macOS 'open' command.");
            } else if (os.contains("win")) {
                rt.exec(new String[]{"rundll32", "url.dll,FileProtocolHandler", url});
                log.info("Opened browser via Windows command.");
            } else if (os.contains("nix") || os.contains("nux")) {
                rt.exec(new String[]{"xdg-open", url});
                log.info("Opened browser via Linux 'xdg-open' command.");
            } else {
                log.warn("Could not determine OS to automatically launch browser.");
            }
        } catch (Exception ex) {
            log.warn("Failed to open browser automatically: {}", ex.getMessage());
        }
    }
}

