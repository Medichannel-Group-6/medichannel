package lk.lankacare.medichannel.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.List;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.ApiException;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.ForbiddenException;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.appointment.AppointmentDetailDto;
import lk.lankacare.medichannel.dto.appointment.AppointmentSummaryDto;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.event.AppointmentCancelledEvent;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.security.AuthUser;

@Service
public class PatientAppointmentService {

    private static final List<AppointmentStatus> ACTIVE_STATUSES = List.of(
            AppointmentStatus.BOOKED, AppointmentStatus.ARRIVED, AppointmentStatus.IN_CONSULTATION);

    private final AppointmentRepository appointmentRepository;
    private final PatientService patientService;
    private final AppointmentMapper appointmentMapper;
    private final AppointmentPolicy appointmentPolicy;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    public PatientAppointmentService(AppointmentRepository appointmentRepository, PatientService patientService,
                                     AppointmentMapper appointmentMapper, AppointmentPolicy appointmentPolicy,
                                     ApplicationEventPublisher eventPublisher, Clock clock) {
        this.appointmentRepository = appointmentRepository;
        this.patientService = patientService;
        this.appointmentMapper = appointmentMapper;
        this.appointmentPolicy = appointmentPolicy;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<AppointmentSummaryDto> list(AuthUser user, String scope, Pageable pageable) {
        Long patientId = patientService.currentPatient(user).getId();
        LocalDate today = LocalDate.now(clock);
        Page<Appointment> appointments;
        if ("upcoming".equalsIgnoreCase(scope)) {
            appointments = appointmentRepository.findUpcomingForPatient(patientId, today, ACTIVE_STATUSES, pageable);
        } else if ("past".equalsIgnoreCase(scope)) {
            appointments = appointmentRepository.findPastForPatient(patientId, today, ACTIVE_STATUSES, pageable);
        } else {
            throw new ApiException(ErrorCode.BAD_REQUEST, "Scope must be either upcoming or past.");
        }
        return PageResponse.of(appointments, appointmentMapper::toSummary);
    }

    @Transactional(readOnly = true)
    public AppointmentDetailDto get(AuthUser user, Long appointmentId) {
        Appointment appointment = loadDetail(appointmentId);
        ensureOwner(user, appointment);
        return appointmentMapper.toDetail(appointment, ZonedDateTime.now(clock));
    }

    @Transactional
    public AppointmentDetailDto cancel(AuthUser user, Long appointmentId) {
        Appointment appointment = loadDetail(appointmentId);
        ensureOwner(user, appointment);
        ZonedDateTime now = ZonedDateTime.now(clock);
        ErrorCode reason = appointmentPolicy.reasonCannotCancel(appointment, now);
        if (reason != null) {
            throw new ConflictException(reason);
        }
        appointment.changeStatus(AppointmentStatus.CANCELLED, OffsetDateTime.now(clock));
        eventPublisher.publishEvent(new AppointmentCancelledEvent(appointment.getId(), appointment.getSession().getId()));
        return appointmentMapper.toDetail(appointment, now);
    }

    @Transactional(readOnly = true)
    public AppointmentDetailDto toDetail(Appointment appointment, ZonedDateTime now) {
        Appointment managed = loadDetail(appointment.getId());
        return appointmentMapper.toDetail(managed, now);
    }

    private Appointment loadDetail(Long appointmentId) {
        return appointmentRepository.findDetailById(appointmentId).orElseThrow(NotFoundException::new);
    }

    private void ensureOwner(AuthUser user, Appointment appointment) {
        Long patientId = patientService.currentPatient(user).getId();
        if (!patientId.equals(appointment.getPatient().getId())) {
            throw new ForbiddenException();
        }
    }
}
