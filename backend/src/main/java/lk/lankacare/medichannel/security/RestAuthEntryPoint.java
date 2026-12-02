package lk.lankacare.medichannel.security;

import java.io.IOException;

import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lk.lankacare.medichannel.common.exception.ErrorCode;

/** 401 UNAUTHENTICATED JSON when a protected route is called without a valid token. */
@Component
public class RestAuthEntryPoint implements AuthenticationEntryPoint {

    private final RestAccessDeniedHandler errorWriter;

    public RestAuthEntryPoint(RestAccessDeniedHandler errorWriter) {
        this.errorWriter = errorWriter;
    }

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException authException) throws IOException {
        errorWriter.write(request, response, ErrorCode.UNAUTHENTICATED);
    }
}
