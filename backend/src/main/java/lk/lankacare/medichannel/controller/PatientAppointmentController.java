package lk.lankacare.medichannel.controller;

import java.time.Clock;
import java.time.ZonedDateTime;

import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import lk.lankacare.medichannel.dto.appointment.AppointmentDetailDto;
import lk.lankacare.medichannel.dto.appointment.AppointmentSummaryDto;
import lk.lankacare.medichannel.dto.appointment.BookRequest;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.service.PatientAppointmentService;
import lk.lankacare.medichannel.service.PatientService;
import lk.lankacare.medichannel.service.BookingService;
import lk.lankacare.medichannel.dto.feedback.FeedbackRequest;
import lk.lankacare.medichannel.dto.feedback.PublicFeedbackDto;
import lk.lankacare.medichannel.service.FeedbackService;

@RestController
@RequestMapping("/api/patient/appointments")
@PreAuthorize("hasRole('CUSTOMER')")
public class PatientAppointmentController {

    private final BookingService bookingService;
    private final PatientService patientService;
    private final PatientAppointmentService appointmentService;
    private final FeedbackService feedbackService;
    private final Clock clock;

    public PatientAppointmentController(BookingService bookingService, PatientService patientService,
                                        PatientAppointmentService appointmentService, FeedbackService feedbackService,
                                        Clock clock) {
        this.bookingService = bookingService;
        this.patientService = patientService;
        this.appointmentService = appointmentService;
        this.feedbackService = feedbackService;
        this.clock = clock;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AppointmentDetailDto book(@Valid @RequestBody BookRequest request) {
        var user = CurrentUser.get();
        var appointment = bookingService.book(patientService.currentPatient(user), request.sessionId(),
                request.reason(), user.id(), false);
        return appointmentService.toDetail(appointment, ZonedDateTime.now(clock));
    }

    @GetMapping
    public lk.lankacare.medichannel.common.response.PageResponse<AppointmentSummaryDto> list(
            @RequestParam(defaultValue = "upcoming") String scope,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return appointmentService.list(CurrentUser.get(), scope,
                PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size))));
    }

    @GetMapping("/{id}")
    public AppointmentDetailDto get(@PathVariable Long id) {
        return appointmentService.get(CurrentUser.get(), id);
    }

    @PostMapping("/{id}/cancel")
    public AppointmentDetailDto cancel(@PathVariable Long id) {
        return appointmentService.cancel(CurrentUser.get(), id);
    }

    @PostMapping("/{id}/feedback")
    @ResponseStatus(HttpStatus.CREATED)
    public PublicFeedbackDto feedback(@PathVariable Long id, @Valid @RequestBody FeedbackRequest request) {
        return feedbackService.submit(CurrentUser.get(), id, request);
    }
}
