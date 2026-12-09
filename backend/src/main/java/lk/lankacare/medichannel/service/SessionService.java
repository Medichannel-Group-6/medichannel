package lk.lankacare.medichannel.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import lk.lankacare.medichannel.common.exception.BadRequestException;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.session.CancelRequest;
import lk.lankacare.medichannel.dto.session.CancelResultDto;
import lk.lankacare.medichannel.dto.session.DelayRequest;
import lk.lankacare.medichannel.dto.session.ManagerSessionDto;
import lk.lankacare.medichannel.dto.session.SessionRequest;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Doctor;
import lk.lankacare.medichannel.entity.Room;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.event.SessionCancelledEvent;
import lk.lankacare.medichannel.event.SessionDelayedEvent;
import lk.lankacare.medichannel.event.SessionStatusChangedEvent;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.DoctorRepository;
import lk.lankacare.medichannel.repository.RoomRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.SessionRepository.ActiveAppointmentCount;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates and updates manager sessions while enforcing BR-01 and BR-02. */
@Service
public class SessionService {

    private static final List<AppointmentStatus> ACTIVE_APPOINTMENT_STATUSES = List.of(
            AppointmentStatus.BOOKED,
            AppointmentStatus.ARRIVED,
            AppointmentStatus.IN_CONSULTATION);

    private final SessionRepository sessionRepository;
    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final RoomRepository roomRepository;
    private final Clock clock;
    private final ApplicationEventPublisher eventPublisher;

    public SessionService(
            SessionRepository sessionRepository,
            AppointmentRepository appointmentRepository,
            DoctorRepository doctorRepository,
            RoomRepository roomRepository,
            Clock clock,
            ApplicationEventPublisher eventPublisher) {
        this.sessionRepository = sessionRepository;
        this.appointmentRepository = appointmentRepository;
        this.doctorRepository = doctorRepository;
        this.roomRepository = roomRepository;
        this.clock = clock;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public PageResponse<ManagerSessionDto> list(
            LocalDate date,
            Long doctorId,
            SessionStatus status,
            int page,
            int size) {
        Page<Session> sessions = sessionRepository.searchManagerSessions(
                date, doctorId, status, PageRequest.of(page, size));
        Map<Long, Long> activeCounts = getActiveCounts(
                sessions.getContent().stream().map(Session::getId).toList());
        return PageResponse.of(sessions, session -> toDto(
                session, activeCounts.getOrDefault(session.getId(), 0L)));
    }

    @Transactional(readOnly = true)
    public ManagerSessionDto get(Long sessionId) {
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(NotFoundException::new);
        return toDto(session, getActiveCounts(List.of(session.getId()))
                .getOrDefault(session.getId(), 0L));
    }

    @Transactional
    public ManagerSessionDto create(SessionRequest request) {
        validateRequest(request);
        Doctor doctor = findActiveDoctor(request.doctorId());
        Room room = resolveRoom(request);
        ensureNoOverlap(doctor, room, request, null);

        Session session = new Session(
                doctor,
                room,
                request.sessionDate(),
                request.startTime(),
                request.endTime(),
                request.sessionType(),
                request.maxPatients(),
                request.minutesPerPatient(),
                request.fee() == null ? doctor.getFee() : request.fee());
        session = sessionRepository.save(session);
        return toDto(session, 0);
    }

    @Transactional
    public ManagerSessionDto update(Long sessionId, SessionRequest request) {
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(NotFoundException::new);
        if (session.getStatus() != SessionStatus.SCHEDULED
                && session.getStatus() != SessionStatus.OPEN) {
            throw new ConflictException(
                    ErrorCode.CONFLICT, "Only scheduled or open sessions can be edited.");
        }

        validateRequest(request);
        if (request.maxPatients() < session.getLastIssuedNumber()) {
            throw new ConflictException(ErrorCode.MAX_BELOW_ISSUED);
        }
        Room room = resolveRoom(request);
        if (session.getLastIssuedNumber() > 0 && scheduleChanged(session, request, room)) {
            throw new ConflictException(
                    ErrorCode.CONFLICT,
                    "Use delay for sessions that already have bookings");
        }

        Doctor doctor = findActiveDoctor(request.doctorId());
        ensureNoOverlap(doctor, room, request, sessionId);

        session.setDoctor(doctor);
        session.setRoom(room);
        session.setSessionDate(request.sessionDate());
        session.setStartTime(request.startTime());
        session.setEndTime(request.endTime());
        session.setSessionType(request.sessionType());
        session.setMaxPatients(request.maxPatients());
        session.setMinutesPerPatient(request.minutesPerPatient());
        session.setFee(request.fee() == null ? doctor.getFee() : request.fee());

        return toDto(session, getActiveCounts(List.of(sessionId))
                .getOrDefault(sessionId, 0L));
    }

    @Transactional
    public ManagerSessionDto open(Long sessionId) {
        Session session = findSessionForUpdate(sessionId);
        if (session.getStatus() != SessionStatus.SCHEDULED) {
            throw new ConflictException(ErrorCode.INVALID_STATUS_TRANSITION);
        }

        session.setStatus(SessionStatus.OPEN);
        eventPublisher.publishEvent(
                new SessionStatusChangedEvent(sessionId, SessionStatus.OPEN.name()));
        return toDto(session, getActiveCounts(List.of(sessionId))
                .getOrDefault(sessionId, 0L));
    }

    @Transactional
    public ManagerSessionDto delay(Long sessionId, DelayRequest request) {
        Session session = findSessionForUpdate(sessionId);
        if (session.getStatus() != SessionStatus.SCHEDULED
                && session.getStatus() != SessionStatus.OPEN
                && session.getStatus() != SessionStatus.IN_PROGRESS) {
            throw new ConflictException(ErrorCode.INVALID_STATUS_TRANSITION);
        }

        int newTotalDelay = session.getDelayMinutes() + request.minutes();
        if (newTotalDelay > 240) {
            throw new ConflictException(
                    ErrorCode.CONFLICT, "The total session delay cannot exceed 240 minutes.");
        }

        session.setDelayMinutes(newTotalDelay);
        eventPublisher.publishEvent(new SessionDelayedEvent(sessionId, newTotalDelay));
        return toDto(session, getActiveCounts(List.of(sessionId))
                .getOrDefault(sessionId, 0L));
    }

    @Transactional
    public CancelResultDto cancel(Long sessionId, CancelRequest request) {
        Session session = findSessionForUpdate(sessionId);
        if (session.getStatus() != SessionStatus.SCHEDULED
                && session.getStatus() != SessionStatus.OPEN) {
            throw new ConflictException(ErrorCode.INVALID_STATUS_TRANSITION);
        }

        session.setStatus(SessionStatus.CANCELLED);
        session.setCancelReason(request.reason());

        List<Appointment> appointments = appointmentRepository
                .findBySessionIdAndStatusInOrderByAppointmentNumber(
                        sessionId, List.of(AppointmentStatus.BOOKED, AppointmentStatus.ARRIVED));
        OffsetDateTime now = OffsetDateTime.now(clock);
        List<Long> cancelledAppointmentIds = new ArrayList<>(appointments.size());
        for (Appointment appointment : appointments) {
            // Paid appointments remain paid; any refund is handled at the counter.
            appointment.changeStatus(AppointmentStatus.CANCELLED, now);
            cancelledAppointmentIds.add(appointment.getId());
        }

        eventPublisher.publishEvent(
                new SessionCancelledEvent(sessionId, List.copyOf(cancelledAppointmentIds)));
        eventPublisher.publishEvent(
                new SessionStatusChangedEvent(sessionId, SessionStatus.CANCELLED.name()));
        return new CancelResultDto(sessionId, cancelledAppointmentIds.size());
    }

    private Session findSessionForUpdate(Long sessionId) {
        return sessionRepository.findByIdForUpdate(sessionId)
                .orElseThrow(NotFoundException::new);
    }

    private void validateRequest(SessionRequest request) {
        if (!request.endTime().isAfter(request.startTime())) {
            throw new BadRequestException("End time must be after start time.");
        }
        if (request.sessionType() == SessionType.PHYSICAL && request.roomId() == null) {
            throw new BadRequestException("Physical sessions require a room.");
        }
        if (request.sessionType() == SessionType.ONLINE && request.roomId() != null) {
            throw new BadRequestException("Online sessions must not have a room.");
        }
        if (request.sessionDate().isBefore(LocalDate.now(clock))) {
            throw new BadRequestException("Session date must be today or later.");
        }
        if (request.fee() != null && request.fee().signum() < 0) {
            throw new BadRequestException("Fee must be zero or greater.");
        }
    }

    private Doctor findActiveDoctor(Long doctorId) {
        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(NotFoundException::new);
        if (!doctor.isActive()) throw new NotFoundException();
        return doctor;
    }

    private Room resolveRoom(SessionRequest request) {
        if (request.sessionType() == SessionType.ONLINE) return null;
        Room room = roomRepository.findById(request.roomId())
                .orElseThrow(() -> new BadRequestException(
                        "Select an active room for a physical session."));
        if (!room.isActive()) {
            throw new BadRequestException("Select an active room for a physical session.");
        }
        return room;
    }

    private void ensureNoOverlap(
            Doctor doctor,
            Room room,
            SessionRequest request,
            Long excludeId) {
        if (sessionRepository.existsDoctorOverlap(
                doctor.getId(),
                request.sessionDate(),
                request.startTime(),
                request.endTime(),
                excludeId,
                SessionStatus.CANCELLED)) {
            throw new ConflictException(ErrorCode.DOCTOR_OVERLAP);
        }
        if (room != null && sessionRepository.existsRoomOverlap(
                room.getId(),
                request.sessionDate(),
                request.startTime(),
                request.endTime(),
                excludeId,
                SessionStatus.CANCELLED)) {
            throw new ConflictException(ErrorCode.ROOM_OVERLAP);
        }
    }

    private boolean scheduleChanged(Session session, SessionRequest request, Room room) {
        Long currentRoomId = session.getRoom() == null ? null : session.getRoom().getId();
        Long requestedRoomId = room == null ? null : room.getId();
        return !Objects.equals(session.getSessionDate(), request.sessionDate())
                || !Objects.equals(session.getStartTime(), request.startTime())
                || !Objects.equals(session.getEndTime(), request.endTime())
                || session.getSessionType() != request.sessionType()
                || !Objects.equals(currentRoomId, requestedRoomId);
    }

    private Map<Long, Long> getActiveCounts(List<Long> sessionIds) {
        if (sessionIds.isEmpty()) return Map.of();
        return sessionRepository.countActiveAppointments(sessionIds, ACTIVE_APPOINTMENT_STATUSES)
                .stream()
                .collect(Collectors.toMap(
                        ActiveAppointmentCount::getSessionId,
                        ActiveAppointmentCount::getActiveCount));
    }

    private static ManagerSessionDto toDto(Session session, long activeCount) {
        Doctor doctor = session.getDoctor();
        Room room = session.getRoom();
        return new ManagerSessionDto(
                session.getId(),
                session.getCreatedAt(),
                doctor.getId(),
                room == null ? null : room.getId(),
                session.getSessionDate(),
                session.getStartTime(),
                session.getEndTime(),
                session.getSessionType(),
                session.getMaxPatients(),
                session.getMinutesPerPatient(),
                session.getFee(),
                session.getStatus(),
                session.getDelayMinutes(),
                session.getLastIssuedNumber(),
                session.getNowServingNumber(),
                session.getCancelReason(),
                session.getVersion(),
                session.getUpdatedAt(),
                doctor.getFullName(),
                doctor.getSpecialisation().getName(),
                room == null ? null : room.getName(),
                session.numbersLeft(),
                activeCount,
                session.bookingClosesAt());
    }
}
