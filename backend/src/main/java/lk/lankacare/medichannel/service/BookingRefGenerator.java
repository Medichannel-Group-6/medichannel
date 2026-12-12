package lk.lankacare.medichannel.service;

import java.security.SecureRandom;

import org.springframework.stereotype.Component;

@Component
public class BookingRefGenerator {

    private static final String ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    private final SecureRandom random = new SecureRandom();

    public String generate() {
        StringBuilder reference = new StringBuilder("MC");
        for (int i = 0; i < 8; i++) {
            reference.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return reference.toString();
    }
}
