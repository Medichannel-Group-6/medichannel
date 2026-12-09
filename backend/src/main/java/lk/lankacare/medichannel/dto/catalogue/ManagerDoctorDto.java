package lk.lankacare.medichannel.dto.catalogue;

import java.math.BigDecimal;

/** Immutable doctor profile data returned to managers. */
public record ManagerDoctorDto(
        Long id,
        Long userId,
        String fullName,
        String slmcRegNo,
        Long specialisationId,
        String specialisationName,
        String qualifications,
        BigDecimal fee,
        String bio,
        boolean active) {
}
