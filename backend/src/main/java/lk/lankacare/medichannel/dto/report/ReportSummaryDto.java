package lk.lankacare.medichannel.dto.report;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ReportSummaryDto(
        LocalDate from,
        LocalDate to,
        long physicalCount,
        long onlineCount,
        BigDecimal noShowRate,
        BigDecimal revenue,
        List<DoctorCountDto> topDoctors,
        List<DoctorRatingDto> ratings) {
}
