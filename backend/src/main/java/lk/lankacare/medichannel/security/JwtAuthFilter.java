package lk.lankacare.medichannel.security;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.repository.UserRepository;

/**
 * Reads "Authorization: Bearer <token>" (sent by the Next.js proxy) and sets the logged-in user.
 * Created in SecurityConfig, not as a @Component, so Spring Boot does not also register it as
 * a plain servlet filter outside the security chain.
 */
public class JwtAuthFilter extends OncePerRequestFilter {

    private static final String BEARER = "Bearer ";
    private static final Set<String> ALLOWED_WHILE_MUST_CHANGE =
            Set.of("/api/auth/me", "/api/auth/change-password");

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final RestAccessDeniedHandler errorWriter;

    public JwtAuthFilter(JwtService jwtService, UserRepository userRepository,
                         RestAccessDeniedHandler errorWriter) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.errorWriter = errorWriter;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith(BEARER)) {
            chain.doFilter(request, response);
            return;
        }

        Claims claims;
        try {
            claims = jwtService.parseAccessToken(header.substring(BEARER.length()).trim());
        } catch (JwtException | IllegalArgumentException ex) {
            // Bad, expired or ws tokens: carry on as a guest. Protected routes then answer 401,
            // and the reason the token failed is never revealed.
            chain.doFilter(request, response);
            return;
        }

        Optional<User> found = parseUserId(claims).flatMap(userRepository::findById);
        if (found.isEmpty()) {
            chain.doFilter(request, response);
            return;
        }
        User user = found.get();
        if (!user.isActive()) {
            errorWriter.write(request, response, ErrorCode.ACCOUNT_INACTIVE);
            return;
        }

        // Role and must-change-password come from the database, not the token, so a role change,
        // a deactivation or a completed password change applies on the very next request.
        AuthUser authUser = new AuthUser(user.getId(), user.getRole(), user.isMustChangePassword());
        if (authUser.mustChangePassword() && !ALLOWED_WHILE_MUST_CHANGE.contains(pathOf(request))) {
            errorWriter.write(request, response, ErrorCode.PASSWORD_CHANGE_REQUIRED);
            return;
        }

        var authentication = new UsernamePasswordAuthenticationToken(authUser, null,
                List.of(new SimpleGrantedAuthority("ROLE_" + authUser.role().name())));
        SecurityContextHolder.getContext().setAuthentication(authentication);
        chain.doFilter(request, response);
    }

    private static Optional<Long> parseUserId(Claims claims) {
        try {
            return Optional.of(Long.valueOf(claims.getSubject()));
        } catch (NumberFormatException ex) {
            return Optional.empty();
        }
    }

    private static String pathOf(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String context = request.getContextPath();
        return (context != null && !context.isEmpty() && uri.startsWith(context))
                ? uri.substring(context.length())
                : uri;
    }
}
