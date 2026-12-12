package lk.lankacare.medichannel.controller;

import java.time.LocalDate;
import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lk.lankacare.medichannel.dto.report.AppointmentsPerDayDto;
import lk.lankacare.medichannel.dto.report.ReportSummaryDto;
import lk.lankacare.medichannel.dto.report.TodayDashboardDto;
import lk.lankacare.medichannel.service.ReportService;

@RestController
@RequestMapping("/api/manager")
@PreAuthorize("hasRole('MANAGER')")
public class ManagerReportController {

    private final ReportService reportService;

    public ManagerReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/dashboard/today")
    public TodayDashboardDto today() {
        return reportService.today();
    }

    @GetMapping("/reports/appointments-per-day")
    public List<AppointmentsPerDayDto> appointmentsPerDay(@RequestParam(required = false) LocalDate from,
                                                          @RequestParam(required = false) LocalDate to) {
        return reportService.appointmentsPerDay(from, to);
    }

    @GetMapping("/reports/summary")
    public ReportSummaryDto summary(@RequestParam(required = false) LocalDate from,
                                    @RequestParam(required = false) LocalDate to) {
        return reportService.summary(from, to);
    }
}
