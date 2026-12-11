package lk.lankacare.medichannel.dto.report;

import java.math.BigDecimal;
import java.util.List;

public record TodayDashboardDto(
        List<TodaySessionDto> sessions,
        long totalAppointmentsToday,
        long paidToday,
        BigDecimal revenueToday) {
}
