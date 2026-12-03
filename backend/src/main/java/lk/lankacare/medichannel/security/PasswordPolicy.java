package lk.lankacare.medichannel.security;

import java.nio.charset.StandardCharsets;

import lk.lankacare.medichannel.common.exception.BadRequestException;

/** BR-10 password rule: 8 or more characters with at least one letter, one digit and one symbol. */
public final class PasswordPolicy {

    public static final int MIN_LENGTH = 8;
    /** bcrypt only uses the first 72 bytes, and Spring Security rejects longer input. */
    public static final int MAX_BYTES = 72;

    public static final String MESSAGE =
            "Use at least 8 characters with a letter, a number and a symbol.";

    private PasswordPolicy() {
    }

    public static boolean isValid(String password) {
        if (password == null || password.length() < MIN_LENGTH
                || password.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            return false;
        }
        boolean letter = false;
        boolean digit = false;
        boolean symbol = false;
        for (int i = 0; i < password.length(); i++) {
            char c = password.charAt(i);
            if (Character.isLetter(c)) {
                letter = true;
            } else if (Character.isDigit(c)) {
                digit = true;
            } else if (!Character.isWhitespace(c)) {
                symbol = true;
            }
        }
        return letter && digit && symbol;
    }

    /** Throws 400 BAD_REQUEST when the password does not meet BR-10. */
    public static void validate(String password) {
        if (!isValid(password)) {
            throw new BadRequestException(MESSAGE);
        }
    }
}
