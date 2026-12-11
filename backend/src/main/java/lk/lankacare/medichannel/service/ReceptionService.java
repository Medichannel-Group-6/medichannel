package lk.lankacare.medichannel.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.BadRequestException;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.dto.reception.NewWalkInPatient;
import lk.lankacare.medichannel.dto.reception.PatientLookupDto;
import lk.lankacare.medichannel.dto.reception.PaymentRequest;
import lk.lankacare.medichannel.dto.reception.ReceptionAppointmentDto;
import lk.lankacare.medichannel.dto.reception.WalkInBookingRequest;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Patient;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.PaymentStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.security.AuthUser;

@Service
public class ReceptionService {

    private static final Pattern NIC = Pattern.compile("^([0-9]{9}[VvXx]|[0-9]{12})$");
    private static final Pattern BOOKING_REF = Pattern.compile("^MC[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$");
    private static final String SEARCH_HINT = "Search by a complete booking reference or a valid NIC; names cannot be searched.";

    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final HmacService hmacService;
    private final BookingService bookingService;
    private final Clock clock;

    public ReceptionService(AppointmentRepository appointmentRepository, PatientRepository patientRepository,
                            HmacService hmacService, BookingService bookingService, Clock clock) {
        this.appointmentRepository = appointmentRepository;
        this.patientRepository = patientRepository;
        this.hmacService = hmacService;
        this.bookingService = bookingService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<ReceptionAppointmentDto> search(LocalDate date, String q, Long sessionId, Pageable pageable) {
        Page<Appointment> page;
        if (q != null && !q.isBlank()) {
            String query = q.trim().toUpperCase(Locale.ROOT);
            if (BOOKING_REF.matcher(query).matches()) {
                page = appointmentRepository.findByBookingRef(query, pageable);
            } else if (NIC.matcher(query).matches()) {
                page = appointmentRepository.findByPatientNicHash(hmacService.hashNic(query), pageable);
            } else {
                throw new BadRequestException(SEARCH_HINT);
            }
        } else if (sessionId == null) {
            page = appointmentRepository.findReceptionByDate(date, pageable);
        } else {
            page = appointmentRepository.findReceptionByDateAndSession(date, sessionId, pageable);
        }
        return PageResponse.of(page, this::toDto);
    }

    @Transactional
    public ReceptionAppointmentDto arrive(Long appointmentId) {
        Appointment appointment = appointmentRepository.findForReceptionById(appointmentId)
                .orElseThrow(NotFoundException::new);
        if (appointment.getSession().getSessionType() != SessionType.PHYSICAL
                || !appointment.getSession().getSessionDate().equals(LocalDate.now(clock))
                || appointment.getStatus() != AppointmentStatus.BOOKED) {
            throw new ConflictException(ErrorCode.INVALID_STATUS_TRANSITION);
        }
        appointment.changeStatus(AppointmentStatus.ARRIVED, OffsetDateTime.now(clock));
        return toDto(appointment);
    }

    @Transactional
    public ReceptionAppointmentDto recordPayment(Long appointmentId, PaymentRequest request) {
        Appointment appointment = appointmentRepository.findForReceptionById(appointmentId)
                .orElseThrow(NotFoundException::new);
        if (appointment.getStatus() == AppointmentStatus.CANCELLED) {
            throw new ConflictException(ErrorCode.INVALID_STATUS_TRANSITION);
        }
        if (appointment.getPaymentStatus() == PaymentStatus.PAID) {
            throw new ConflictException(ErrorCode.CONFLICT, "Payment has already been recorded.");
        }
        if (request.amount().compareTo(appointment.getSession().getFee()) != 0) {
            throw new BadRequestException("The payment amount must match the session fee.");
        }
        appointment.markPaid(request.method(), request.amount(), OffsetDateTime.now(clock));
        return toDto(appointment);
    }

    @Transactional(readOnly = true)
    public PatientLookupDto lookupByNic(String nic) {
        Patient patient = patientRepository.findByNicHash(hmacService.hashNic(nic))
                .orElseThrow(NotFoundException::new);
        return toLookup(patient);
    }

    @Transactional
    public ReceptionAppointmentDto walkIn(WalkInBookingRequest request, AuthUser manager) {
        if (!request.isPatientSourceValid()) {
            throw new BadRequestException("Provide exactly one of patientId or newPatient.");
        }
        Patient patient;
        if (request.patientId() != null) {
            patient = patientRepository.findById(request.patientId()).orElseThrow(NotFoundException::new);
        } else {
            NewWalkInPatient input = request.newPatient();
            LocalDate today = LocalDate.now(clock);
            if (!input.dateOfBirth().isBefore(today) || input.dateOfBirth().isBefore(today.minusYears(120))) {
                throw new BadRequestException("Date of birth must be in the past and no more than 120 years ago.");
            }
            String nicHash = hmacService.hashNic(input.nic());
            if (patientRepository.existsByNicHash(nicHash)) {
                throw new ConflictException(ErrorCode.NIC_TAKEN, "Look up this NIC before creating a walk-in patient.");
            }
            patient = patientRepository.saveAndFlush(new Patient(null, input.fullName().trim(),
                    HmacService.normaliseNic(input.nic()), nicHash, input.dateOfBirth(), input.gender(),
                    input.phone().trim(), input.address().trim(), true));
        }
        Appointment appointment = bookingService.book(patient, request.sessionId(), request.reason(),
                manager.id(), true);
        return toDto(appointment);
    }

    private ReceptionAppointmentDto toDto(Appointment appointment) {
        var session = appointment.getSession();
        return new ReceptionAppointmentDto(appointment.getId(), appointment.getBookingRef(),
                appointment.getAppointmentNumber(), appointment.getPatient().getFullName(),
                appointment.getPatient().getNic(), appointment.getPatient().getPhone(),
                appointment.getPatient().isWalkIn(), session.getId(), session.getDoctor().getFullName(),
                session.getSessionDate(), session.getStartTime(), session.getSessionType(),
                session.getRoom() == null ? null : session.getRoom().getName(), appointment.getStatus(),
                appointment.getPaymentStatus(), appointment.getPaymentMethod(), appointment.getPaidAmount(),
                session.getFee(), session.estimatedTimeFor(appointment.getAppointmentNumber()),
                appointment.getCreatedAt());
    }

    private static PatientLookupDto toLookup(Patient patient) {
        return new PatientLookupDto(patient.getId(), patient.getFullName(), patient.getNic(), patient.getPhone(),
                patient.isWalkIn(), patient.getUser() != null);
    }
}
