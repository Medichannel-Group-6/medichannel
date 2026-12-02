package lk.lankacare.medichannel.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Every error code the API can return (PROJECT_KNOWLEDGE section 11). The default message is
 * safe to show to users: it never contains data from the request or the database.
 */
public enum ErrorCode {

    VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "Some fields are not valid. Check them and try again."),
    BAD_REQUEST(HttpStatus.BAD_REQUEST, "The request could not be read."),

    UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "Please log in to continue."),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED,
            "Invalid email or password, or the account is temporarily locked."),

    FORBIDDEN(HttpStatus.FORBIDDEN, "You do not have permission to do this."),
    PASSWORD_CHANGE_REQUIRED(HttpStatus.FORBIDDEN, "Change your password to continue."),
    ACCOUNT_INACTIVE(HttpStatus.FORBIDDEN, "This account is inactive. Contact the hospital."),

    NOT_FOUND(HttpStatus.NOT_FOUND, "We could not find what you asked for."),

    CONFLICT(HttpStatus.CONFLICT, "This change conflicts with the current data. Refresh and try again."),
    EMAIL_TAKEN(HttpStatus.CONFLICT, "An account with this email already exists."),
    NIC_TAKEN(HttpStatus.CONFLICT, "A patient with this NIC number is already registered."),
    SLMC_TAKEN(HttpStatus.CONFLICT, "A doctor with this SLMC registration number already exists."),
    NAME_TAKEN(HttpStatus.CONFLICT, "This name is already in use."),
    DOCTOR_OVERLAP(HttpStatus.CONFLICT, "The doctor already has a session at this time."),
    ROOM_OVERLAP(HttpStatus.CONFLICT, "The room is already booked at this time."),
    SESSION_NOT_OPEN(HttpStatus.CONFLICT, "This session is not open for booking."),
    BOOKING_CLOSED(HttpStatus.CONFLICT, "Booking for this session has closed."),
    SESSION_FULL(HttpStatus.CONFLICT, "No appointment numbers are left in this session."),
    DUPLICATE_BOOKING(HttpStatus.CONFLICT, "You already have an appointment in this session."),
    CANCEL_WINDOW_PASSED(HttpStatus.CONFLICT,
            "Appointments can be cancelled until 3 hours before the session starts."),
    CANCEL_NOT_ALLOWED(HttpStatus.CONFLICT, "This appointment can no longer be cancelled."),
    INVALID_STATUS_TRANSITION(HttpStatus.CONFLICT, "This action is not possible in the current status."),
    FEEDBACK_EXISTS(HttpStatus.CONFLICT, "Feedback has already been given for this appointment."),
    FEEDBACK_NOT_ALLOWED(HttpStatus.CONFLICT, "Feedback can be given only after a completed appointment."),
    CONSULTATION_CLOSED(HttpStatus.CONFLICT, "This consultation has ended."),
    CANNOT_CHANGE_OWN_ACCOUNT(HttpStatus.CONFLICT, "You cannot change the status of your own account."),
    MAX_BELOW_ISSUED(HttpStatus.CONFLICT,
            "Maximum patients cannot be lower than the numbers already issued."),

    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong on our side. Please try again.");

    private final HttpStatus status;
    private final String defaultMessage;

    ErrorCode(HttpStatus status, String defaultMessage) {
        this.status = status;
        this.defaultMessage = defaultMessage;
    }

    public HttpStatus status() {
        return status;
    }

    public String defaultMessage() {
        return defaultMessage;
    }
}
