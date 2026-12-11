package lk.lankacare.medichannel.service;

import java.time.Clock;
import java.time.ZonedDateTime;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Patient;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.event.AppointmentBookedEvent;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.UserRepository;

@Service
public class BookingService {

    private final SessionRepository sessionRepository;
    private final AppointmentRepository appointmentRepository;
    private final UserRepository userRepository;
    private final BookingRefGenerator bookingRefGenerator;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    public BookingService(SessionRepository sessionRepository, AppointmentRepository appointmentRepository,
                          UserRepository userRepository, BookingRefGenerator bookingRefGenerator,
                          ApplicationEventPublisher eventPublisher, Clock clock) {
        this.sessionRepository = sessionRepository;
        this.appointmentRepository = appointmentRepository;
        this.userRepository = userRepository;
        this.bookingRefGenerator = bookingRefGenerator;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    @Transactional
    public Appointment book(Patient patient, Long sessionId, String reason, Long bookedByUserId, boolean walkIn) {
        Session session = sessionRepository.findByIdForUpdate(sessionId).orElseThrow(NotFoundException::new);
        ZonedDateTime now = ZonedDateTime.now(clock);

        if (walkIn) {
            if (session.getSessionType() != SessionType.PHYSICAL
                    || (session.getStatus() != SessionStatus.OPEN && session.getStatus() != SessionStatus.IN_PROGRESS)
                    || !now.isBefore(session.endDateTime())) {
                throw new ConflictException(ErrorCode.BOOKING_CLOSED);
            }
        } else {
            if (session.getStatus() != SessionStatus.OPEN) {
                throw new ConflictException(ErrorCode.SESSION_NOT_OPEN);
            }
            if (!session.isBookingOpen(now)) {
                throw new ConflictException(ErrorCode.BOOKING_CLOSED);
            }
        }

        if (appointmentRepository.existsBySessionIdAndPatientIdAndStatusNot(
                sessionId, patient.getId(), AppointmentStatus.CANCELLED)) {
            throw new ConflictException(ErrorCode.DUPLICATE_BOOKING);
        }

        int number = session.issueNextNumber();
        User bookedBy = userRepository.findById(bookedByUserId).orElseThrow(NotFoundException::new);
        String bookingRef;
        do {
            bookingRef = bookingRefGenerator.generate();
        } while (appointmentRepository.existsByBookingRef(bookingRef));

        Appointment appointment = appointmentRepository.save(new Appointment(session, patient, number,
                bookingRef, reason == null ? null : reason.trim(), bookedBy));
        eventPublisher.publishEvent(new AppointmentBookedEvent(appointment.getId(), session.getId()));
        return appointment;
    }
}
