package lk.lankacare.medichannel.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.BadRequestException;
import lk.lankacare.medichannel.dto.report.AppointmentsPerDayDto;
import lk.lankacare.medichannel.dto.report.ReportSummaryDto;
import lk.lankacare.medichannel.dto.report.TodayDashboardDto;
import lk.lankacare.medichannel.dto.report.TodaySessionDto;
import lk.lankacare.medichannel.repository.ReportRepository;

@Service
public class ReportService {

    private static final int DEFAULT_RANGE_DAYS = 30;
    private static final int MAX_RANGE_DAYS = 366;
    private final ReportRepository reportRepository;
    private final Clock clock;

    public ReportService(ReportRepository reportRepository, Clock clock) {
        this.reportRepository = reportRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public TodayDashboardDto today() {
        LocalDate today = LocalDate.now(clock);
        List<TodaySessionDto> sessions = reportRepository.todaySessions(today);
        Object[] totals = reportRepository.todayTotals(today);
        return new TodayDashboardDto(sessions, ((Number) totals[0]).longValue(),
                ((Number) totals[1]).longValue(), asMoney(totals[2]));
    }

    @Transactional(readOnly = true)
    public List<AppointmentsPerDayDto> appointmentsPerDay(LocalDate from, LocalDate to) {
        DateRange range = range(from, to);
        return reportRepository.appointmentsPerDay(range.from(), range.to());
    }

    @Transactional(readOnly = true)
    public ReportSummaryDto summary(LocalDate from, LocalDate to) {
        DateRange range = range(from, to);
        Object[] counts = reportRepository.summaryCounts(range.from(), range.to());
        long noShow = ((Number) counts[2]).longValue();
        long completed = ((Number) counts[3]).longValue();
        BigDecimal rate = completed + noShow == 0 ? BigDecimal.ZERO
                : BigDecimal.valueOf(noShow).divide(BigDecimal.valueOf(completed + noShow), 3, RoundingMode.HALF_UP);
        return new ReportSummaryDto(range.from(), range.to(), ((Number) counts[0]).longValue(),
                ((Number) counts[1]).longValue(), rate, asMoney(counts[4]),
                reportRepository.topDoctors(range.from(), range.to()),
                reportRepository.ratings(range.from(), range.to()));
    }

    private DateRange range(LocalDate from, LocalDate to) {
        LocalDate today = LocalDate.now(clock);
        LocalDate start = from == null ? today.minusDays(DEFAULT_RANGE_DAYS - 1L) : from;
        LocalDate end = to == null ? today : to;
        if (start.isAfter(end) || ChronoUnit.DAYS.between(start, end) + 1 > MAX_RANGE_DAYS) {
            throw new BadRequestException("Choose a date range of 366 days or fewer, with the start on or before the end.");
        }
        return new DateRange(start, end);
    }

    private static BigDecimal asMoney(Object value) {
        return (value instanceof BigDecimal decimal ? decimal : new BigDecimal(value.toString()))
                .setScale(2, RoundingMode.HALF_UP);
    }

    private record DateRange(LocalDate from, LocalDate to) {
    }
}
