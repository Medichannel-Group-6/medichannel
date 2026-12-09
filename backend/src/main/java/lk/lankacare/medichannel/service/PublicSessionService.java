package lk.lankacare.medichannel.service;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.session.PublicSessionDto;
import lk.lankacare.medichannel.entity.Room;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.SessionRepository.ActiveAppointmentCount;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Searches public sessions and maps safe, non-patient session details. */
@Service
public class PublicSessionService {

    private static final List<SessionStatus> PUBLIC_STATUSES = List.of(
            SessionStatus.SCHEDULED, SessionStatus.OPEN, SessionStatus.IN_PROGRESS);
    private static final List<AppointmentStatus> ACTIVE_APPOINTMENT_STATUSES = List.of(
            AppointmentStatus.BOOKED,
            AppointmentStatus.ARRIVED,
            AppointmentStatus.IN_CONSULTATION);

    private final SessionRepository sessionRepository;
    private final Clock clock;

    public PublicSessionService(SessionRepository sessionRepository, Clock clock) {
        this.sessionRepository = sessionRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<PublicSessionDto> search(
            Long doctorId,
            Long specialisationId,
            LocalDate date,
            SessionType type,
            int page,
            int size) {
        LocalDate sessionDate = date == null ? LocalDate.now(clock) : date;
        Page<Session> sessions = sessionRepository.searchPublicSessions(
                doctorId,
                specialisationId,
                sessionDate,
                type,
                PUBLIC_STATUSES,
                PageRequest.of(page, size));
        Map<Long, Long> activeCounts = getActiveCounts(
                sessions.getContent().stream().map(Session::getId).toList());
        return PageResponse.of(sessions, session -> toDto(
                session, activeCounts.getOrDefault(session.getId(), 0L)));
    }

    @Transactional(readOnly = true)
    public PublicSessionDto get(Long sessionId) {
        Session session = sessionRepository.findPublicSessionById(sessionId)
                .orElseThrow(NotFoundException::new);
        return toDto(session, getActiveCounts(List.of(sessionId))
                .getOrDefault(sessionId, 0L));
    }

    private Map<Long, Long> getActiveCounts(List<Long> sessionIds) {
        if (sessionIds.isEmpty()) return Map.of();
        return sessionRepository.countActiveAppointments(
                        sessionIds, ACTIVE_APPOINTMENT_STATUSES)
                .stream()
                .collect(Collectors.toMap(
                        ActiveAppointmentCount::getSessionId,
                        ActiveAppointmentCount::getActiveCount));
    }

    private PublicSessionDto toDto(Session session, long activeCount) {
        Room room = session.getRoom();
        int numbersLeft = session.numbersLeft();
        return new PublicSessionDto(
                session.getId(),
                session.getDoctor().getId(),
                session.getDoctor().getFullName(),
                session.getDoctor().getSpecialisation().getName(),
                session.getSessionDate(),
                session.getStartTime(),
                session.getEndTime(),
                session.getSessionType(),
                room == null ? null : room.getName(),
                session.getFee(),
                session.getStatus(),
                session.getDelayMinutes(),
                session.getMaxPatients(),
                numbersLeft,
                activeCount,
                numbersLeft > 0 ? session.estimatedTimeFor(session.getLastIssuedNumber() + 1) : null,
                session.isBookingOpen(clock),
                session.bookingClosesAt());
    }
}
