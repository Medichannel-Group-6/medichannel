package lk.lankacare.medichannel.entity;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;

import org.hibernate.annotations.UpdateTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * A doctor's channelling session. Holds the shared booking rules as pure methods; callers pass
 * the current time (from the injected Clock), so the rules are easy to test.
 */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "sessions")
public class Session extends BaseEntity {

    /** BR-05: patient self-booking closes this many minutes before the start. */
    public static final int PHYSICAL_BOOKING_CUTOFF_MINUTES = 60;
    public static final int ONLINE_BOOKING_CUTOFF_MINUTES = 30;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "doctor_id", nullable = false)
    private Doctor doctor;

    /** Required for PHYSICAL, null for ONLINE (BR-01, also a DB check). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id")
    private Room room;

    @Column(name = "session_date", nullable = false)
    private LocalDate sessionDate;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Enumerated(EnumType.STRING)
    @Column(name = "session_type", nullable = false, length = 10)
    private SessionType sessionType;

    @Column(name = "max_patients", nullable = false)
    private int maxPatients;

    @Column(name = "minutes_per_patient", nullable = false)
    private int minutesPerPatient;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal fee;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private SessionStatus status = SessionStatus.SCHEDULED;

    @Column(name = "delay_minutes", nullable = false)
    private int delayMinutes;

    @Column(name = "last_issued_number", nullable = false)
    private int lastIssuedNumber;

    @Column(name = "now_serving_number", nullable = false)
    private int nowServingNumber;

    @Column(name = "cancel_reason", length = 255)
    private String cancelReason;

    @Version
    @Column(nullable = false)
    private long version;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public Session(Doctor doctor, Room room, LocalDate sessionDate, LocalTime startTime, LocalTime endTime,
                   SessionType sessionType, int maxPatients, int minutesPerPatient, BigDecimal fee) {
        this.doctor = doctor;
        this.room = room;
        this.sessionDate = sessionDate;
        this.startTime = startTime;
        this.endTime = endTime;
        this.sessionType = sessionType;
        this.maxPatients = maxPatients;
        this.minutesPerPatient = minutesPerPatient;
        this.fee = fee;
    }

    public ZonedDateTime startDateTime() {
        return ZonedDateTime.of(sessionDate, startTime, TimeUtil.COLOMBO);
    }

    public ZonedDateTime endDateTime() {
        return ZonedDateTime.of(sessionDate, endTime, TimeUtil.COLOMBO);
    }

    /** BR-05: 60 minutes before a PHYSICAL start, 30 minutes before an ONLINE start. */
    public ZonedDateTime bookingClosesAt() {
        int cutoff = sessionType == SessionType.ONLINE
                ? ONLINE_BOOKING_CUTOFF_MINUTES
                : PHYSICAL_BOOKING_CUTOFF_MINUTES;
        return startDateTime().minusMinutes(cutoff);
    }

    /** BR-05: patients can book only while the session is OPEN and before the cut-off. */
    public boolean isBookingOpen(ZonedDateTime now) {
        return status == SessionStatus.OPEN && now.isBefore(bookingClosesAt());
    }

    public boolean isBookingOpen(Clock clock) {
        return isBookingOpen(ZonedDateTime.now(clock));
    }

    /** BR-06: start + (number - 1) x minutes per patient + current delay. */
    public ZonedDateTime estimatedTimeFor(int number) {
        if (number < 1) {
            throw new IllegalArgumentException("Appointment numbers start at 1");
        }
        long offset = (long) (number - 1) * minutesPerPatient + delayMinutes;
        return startDateTime().plusMinutes(offset);
    }

    /** Cancelled numbers are never reused (BR-03), so cancellations do not free a number. */
    public int numbersLeft() {
        return Math.max(0, maxPatients - lastIssuedNumber);
    }

    /**
     * BR-03: the next number is last issued + 1. Call only on a row locked with
     * SessionRepository.findByIdForUpdate so two bookings never get the same number.
     */
    public int issueNextNumber() {
        if (lastIssuedNumber >= maxPatients) {
            throw new ConflictException(ErrorCode.SESSION_FULL);
        }
        lastIssuedNumber++;
        return lastIssuedNumber;
    }
}
