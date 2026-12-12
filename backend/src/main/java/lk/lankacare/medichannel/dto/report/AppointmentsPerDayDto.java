package lk.lankacare.medichannel.dto.report;

import java.time.LocalDate;

public record AppointmentsPerDayDto(
        LocalDate date,
        long total,
        long physical,
        long online) {
}
