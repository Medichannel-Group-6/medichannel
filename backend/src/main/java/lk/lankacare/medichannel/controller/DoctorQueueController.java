package lk.lankacare.medichannel.controller;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lk.lankacare.medichannel.dto.queue.DoctorPatientRowDto;
import lk.lankacare.medichannel.dto.queue.QueueActionResultDto;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.service.QueueService;

@RestController
@RequestMapping("/api/doctor")
@PreAuthorize("hasRole('DOCTOR')")
public class DoctorQueueController {

    private final QueueService queueService;

    public DoctorQueueController(QueueService queueService) {
        this.queueService = queueService;
    }

    @GetMapping("/sessions/{id}/patients")
    public List<DoctorPatientRowDto> patients(@PathVariable Long id) {
        return queueService.patients(CurrentUser.get(), id);
    }

    @PostMapping("/sessions/{id}/start")
    public QueueActionResultDto startSession(@PathVariable Long id) {
        return queueService.start(CurrentUser.get(), id);
    }

    @PostMapping("/sessions/{id}/call-next")
    public QueueActionResultDto callNext(@PathVariable Long id) {
        return queueService.callNext(CurrentUser.get(), id);
    }

    @PostMapping("/appointments/{id}/start")
    public QueueActionResultDto startAppointment(@PathVariable Long id) {
        return queueService.startAppointment(CurrentUser.get(), id);
    }

    @PostMapping("/appointments/{id}/complete")
    public QueueActionResultDto completeAppointment(@PathVariable Long id) {
        return queueService.complete(CurrentUser.get(), id);
    }

    @PostMapping("/appointments/{id}/no-show")
    public QueueActionResultDto markNoShow(@PathVariable Long id) {
        return queueService.noShow(CurrentUser.get(), id);
    }

    @PostMapping("/sessions/{id}/end")
    public QueueActionResultDto endSession(@PathVariable Long id) {
        return queueService.end(CurrentUser.get(), id);
    }
}
