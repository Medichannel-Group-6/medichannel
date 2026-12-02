package lk.lankacare.medichannel.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Base for every expected API error. The message is shown to the user, so it must never
 * contain personal or medical data.
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final ErrorCode code;

    public ApiException(HttpStatus status, ErrorCode code, String message) {
        super(message != null ? message : code.defaultMessage());
        this.status = status;
        this.code = code;
    }

    public ApiException(ErrorCode code, String message) {
        this(code.status(), code, message);
    }

    public ApiException(ErrorCode code) {
        this(code.status(), code, code.defaultMessage());
    }

    public HttpStatus getStatus() {
        return status;
    }

    public ErrorCode getCode() {
        return code;
    }
}
