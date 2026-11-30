package com.duffle.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtUtil jwtUtil;

    public JwtAuthenticationFilter(JwtUtil jwtUtil) {
        this.jwtUtil = jwtUtil;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String token = parseBearerToken(request);

        if (StringUtils.hasText(token)) {
            if (jwtUtil.validateToken(token)) {
                String email = jwtUtil.getEmailFromToken(token);
                Long userId = jwtUtil.getUserIdFromToken(token);

                // log.debug("Authenticated request [{}] {} for user [userId={}, email={}]", 
                //         request.getMethod(), request.getRequestURI(), userId, email);
                log.info("🔐 [{}] {} - Authenticated (userId={}, email={})", 
                        request.getMethod(), request.getRequestURI(), userId, email);

                UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                        email, null, Collections.emptyList());
                authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

                SecurityContextHolder.getContext().setAuthentication(authentication);
                request.setAttribute("currentUserId", userId);
                request.setAttribute("currentUserEmail", email);
            } else {
                log.warn("Invalid JWT Bearer token provided for request [{}] {}", 
                        request.getMethod(), request.getRequestURI());
            }
        } else {
            // log.trace("Unauthenticated request [{}] {}", request.getMethod(), request.getRequestURI());
            String uri = request.getRequestURI();
            if (uri.startsWith("/api/")) {
                log.info("🌐 [{}] {} - Public/Unauthenticated API request", request.getMethod(), uri);
            } else {
                // log.debug("🌐 [{}] {} - Static resource request", request.getMethod(), uri);
                log.info("🌐 [{}] {} - Static resource request", request.getMethod(), uri);
            }
        }

        filterChain.doFilter(request, response);
    }

    private String parseBearerToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (StringUtils.hasText(header) && header.startsWith("Bearer ")) {
            return header.substring(7);
        }
        return null;
    }
}
