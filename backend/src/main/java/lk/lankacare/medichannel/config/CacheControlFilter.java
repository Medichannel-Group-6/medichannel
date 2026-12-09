package lk.lankacare.medichannel.config;

import java.io.IOException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Applies explicit caching policy and compression variation to API responses. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class CacheControlFilter extends OncePerRequestFilter {

    private static final String PUBLIC_CACHE_CONTROL = "public, max-age=60";
    private static final String PRIVATE_CACHE_CONTROL = "no-store";
    private static final String PUBLIC_SPECIALISATIONS = "/api/public/specialisations";
    private static final String PUBLIC_DOCTORS = "/api/public/doctors";

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        String contextPath = request.getContextPath();
        String requestPath = request.getRequestURI();
        if (requestPath.startsWith(contextPath)) {
            requestPath = requestPath.substring(contextPath.length());
        }

        if (requestPath.equals("/api") || requestPath.startsWith("/api/")) {
            response.setHeader("Cache-Control", isPublicCacheablePath(requestPath)
                    ? PUBLIC_CACHE_CONTROL
                    : PRIVATE_CACHE_CONTROL);
            response.addHeader("Vary", "Accept-Encoding");
        }

        filterChain.doFilter(request, response);
    }

    private boolean isPublicCacheablePath(String path) {
        return path.equals(PUBLIC_SPECIALISATIONS)
                || path.equals(PUBLIC_DOCTORS)
                || path.startsWith(PUBLIC_DOCTORS + "/");
    }
}
