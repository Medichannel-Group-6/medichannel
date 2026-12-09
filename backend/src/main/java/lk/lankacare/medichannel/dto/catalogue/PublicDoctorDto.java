package lk.lankacare.medichannel.dto.catalogue;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Public doctor profile and next session summary; contains no account information. */
public record PublicDoctorDto(
        Long id,
        String fullName,
        Long specialisationId,
        String specialisationName,
        String qualifications,
        BigDecimal fee,
        String bio,
        BigDecimal averageRating,
        long ratingCount,
        LocalDate nextSessionDate) {
}
