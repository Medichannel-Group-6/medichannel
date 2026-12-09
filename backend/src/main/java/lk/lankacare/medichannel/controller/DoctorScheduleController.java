package lk.lankacare.medichannel.controller;

import java.time.LocalDate;
import java.util.List;
import lk.lankacare.medichannel.dto.session.DoctorSessionDto;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.service.DoctorScheduleService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Authenticated doctor's schedule endpoints. */
@RestController
@RequestMapping("/api/doctor/sessions")
@PreAuthorize("hasRole('DOCTOR')")
public class DoctorScheduleController {

    private final DoctorScheduleService doctorScheduleService;

    public DoctorScheduleController(DoctorScheduleService doctorScheduleService) {
        this.doctorScheduleService = doctorScheduleService;
    }

    @GetMapping
    public List<DoctorSessionDto> list(
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to) {
        return doctorScheduleService.list(CurrentUser.get().id(), from, to);
    }
}
