package lk.lankacare.medichannel.dto.report;

import java.math.BigDecimal;

public record DoctorRatingDto(
        Long doctorId,
        String name,
        BigDecimal average,
        long count) {
}
