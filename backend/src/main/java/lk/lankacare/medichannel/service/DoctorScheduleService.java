package lk.lankacare.medichannel.service;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lk.lankacare.medichannel.common.exception.BadRequestException;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.dto.session.DoctorSessionDto;
import lk.lankacare.medichannel.entity.Doctor;
import lk.lankacare.medichannel.entity.Room;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.AppointmentRepository.SessionAppointmentCounts;
import lk.lankacare.medichannel.repository.DoctorRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Loads a doctor's own sessions and their appointment counts in one grouped query. */
@Service
public class DoctorScheduleService {

    private final DoctorRepository doctorRepository;
    private final SessionRepository sessionRepository;
    private final AppointmentRepository appointmentRepository;
    private final Clock clock;

    public DoctorScheduleService(
            DoctorRepository doctorRepository,
            SessionRepository sessionRepository,
            AppointmentRepository appointmentRepository,
            Clock clock) {
        this.doctorRepository = doctorRepository;
        this.sessionRepository = sessionRepository;
        this.appointmentRepository = appointmentRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<DoctorSessionDto> list(Long userId, LocalDate from, LocalDate to) {
        LocalDate today = LocalDate.now(clock);
        LocalDate fromDate = from == null ? today : from;
        LocalDate toDate = to == null ? today.plusDays(14) : to;
        if (fromDate.isAfter(toDate)) {
            throw new BadRequestException("The from date must be on or before the to date.");
        }

        Doctor doctor = doctorRepository.findByUserId(userId)
                .orElseThrow(NotFoundException::new);
        List<Session> sessions = sessionRepository.findDoctorSessions(
                doctor.getId(), fromDate, toDate);
        List<Long> sessionIds = sessions.stream().map(Session::getId).toList();
        Map<Long, SessionAppointmentCounts> counts = getAppointmentCounts(sessionIds);

        return sessions.stream()
                .map(session -> toDto(session, counts.get(session.getId())))
                .toList();
    }

    private Map<Long, SessionAppointmentCounts> getAppointmentCounts(List<Long> sessionIds) {
        if (sessionIds.isEmpty()) return Map.of();
        return appointmentRepository.countBySessionIdsGrouped(
                        sessionIds,
                        AppointmentStatus.BOOKED,
                        AppointmentStatus.ARRIVED,
                        AppointmentStatus.COMPLETED,
                        List.of(
                                AppointmentStatus.BOOKED,
                                AppointmentStatus.ARRIVED,
                                AppointmentStatus.COMPLETED))
                .stream()
                .collect(Collectors.toMap(
                        SessionAppointmentCounts::getSessionId,
                        counts -> counts));
    }

    private static DoctorSessionDto toDto(Session session, SessionAppointmentCounts counts) {
        Room room = session.getRoom();
        return new DoctorSessionDto(
                session.getId(),
                session.getSessionDate(),
                session.getStartTime(),
                session.getEndTime(),
                session.getSessionType(),
                room == null ? null : room.getName(),
                session.getStatus(),
                counts == null ? 0 : counts.getBookedCount(),
                counts == null ? 0 : counts.getArrivedCount(),
                counts == null ? 0 : counts.getCompletedCount(),
                session.getNowServingNumber());
    }
}
