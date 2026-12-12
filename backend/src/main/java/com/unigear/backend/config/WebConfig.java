package com.unigear.backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.webmvc.autoconfigure.WebMvcRegistrations;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import com.unigear.backend.service.UploadService;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final AccountStatusInterceptor accountStatusInterceptor;
    private final UploadService uploadService;

    public WebConfig(AccountStatusInterceptor accountStatusInterceptor, UploadService uploadService) {
        this.accountStatusInterceptor = accountStatusInterceptor;
        this.uploadService = uploadService;
    }

    // Uploaded product images: /unigear/uploads/images/{random name}.jpg|png, read from the uploads folder.
    // Spring's resource handler refuses "../" tricks, so nothing outside that folder can be read.
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String location = uploadService.getImageDir().toUri().toString();
        registry.addResourceHandler("/uploads/images/**")
                .addResourceLocations(location.endsWith("/") ? location : location + "/");
    }

    // Locked users are logged out on their next API call
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(accountStatusInterceptor).addPathPatterns("/api/**");
    }

    @Value("${CORS_ALLOWED_ORIGINS:http://localhost:5173,http://localhost:3000}")
    private String[] allowedOrigins;

    @Override
    public void addCorsMappings(CorsRegistry registry){
        registry.addMapping("/api/**")
                .allowedOrigins(allowedOrigins)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowCredentials(true);
    }
}