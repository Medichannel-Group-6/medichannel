package lk.lankacare.medichannel.common.exception;

import org.springframework.http.HttpStatus;

public class ConflictException extends ApiException {

    public ConflictException(ErrorCode code) {
        super(HttpStatus.CONFLICT, code, code.defaultMessage());
    }

    public ConflictException(ErrorCode code, String message) {
        super(HttpStatus.CONFLICT, code, message);
    }
}
