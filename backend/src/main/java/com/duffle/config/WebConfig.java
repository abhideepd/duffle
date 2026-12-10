package com.duffle.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.io.File;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // Serve built Angular static files from ../frontend/dist/rel8-frontend/browser when running locally
        File angularDistDir = new File("../frontend/dist/rel8-frontend/browser");
        if (!angularDistDir.exists()) {
            angularDistDir = new File("frontend/dist/rel8-frontend/browser");
        }

        String frontendPath = "file:" + angularDistDir.getAbsolutePath() + "/";

        registry.addResourceHandler("/**")
                .addResourceLocations(frontendPath, "classpath:/static/", "classpath:/public/");
    }

    @Override
    public void addViewControllers(org.springframework.web.servlet.config.annotation.ViewControllerRegistry registry) {
        registry.addViewController("/install").setViewName("forward:/index.html");
        registry.addViewController("/install.html").setViewName("forward:/index.html");
        registry.addViewController("/settings").setViewName("forward:/index.html");
        registry.addViewController("/settings.html").setViewName("forward:/index.html");
        registry.addViewController("/config").setViewName("forward:/index.html");
        registry.addViewController("/profile").setViewName("forward:/index.html");
        registry.addViewController("/profile.html").setViewName("forward:/index.html");
        registry.addViewController("/profile/{username:[^\\.]+}").setViewName("forward:/index.html");
    }
}

