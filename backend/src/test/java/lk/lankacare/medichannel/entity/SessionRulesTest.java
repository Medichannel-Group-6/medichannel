package lk.lankacare.medichannel.entity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;

import org.junit.jupiter.api.Test;

import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

class SessionRulesTest {

    private static final LocalDate DATE = LocalDate.of(2026, 12, 4);

    @Test
    void physicalBookingClosesSixtyMinutesBeforeStart() {
        Session session = openSession(SessionType.PHYSICAL, 10);

        assertThat(session.bookingClosesAt()).isEqualTo(at(9, 0));
        assertThat(session.isBookingOpen(at(8, 59))).isTrue();
        assertThat(session.isBookingOpen(at(9, 0))).isFalse();
    }

    @Test
    void onlineBookingClosesThirtyMinutesBeforeStart() {
        Session session = openSession(SessionType.ONLINE, 10);

        assertThat(session.bookingClosesAt()).isEqualTo(at(9, 30));
        assertThat(session.isBookingOpen(at(9, 29))).isTrue();
        assertThat(session.isBookingOpen(at(9, 30))).isFalse();
    }

    @Test
    void bookingNeedsOpenStatus() {
        Session session = openSession(SessionType.PHYSICAL, 10);
        session.setStatus(SessionStatus.SCHEDULED);

        assertThat(session.isBookingOpen(at(7, 0))).isFalse();
    }

    @Test
    void estimatedTimeAddsSlotsAndDelay() {
        Session session = openSession(SessionType.PHYSICAL, 10);

        assertThat(session.estimatedTimeFor(1)).isEqualTo(at(10, 0));
        assertThat(session.estimatedTimeFor(5)).isEqualTo(at(10, 40));

        session.setDelayMinutes(15);
        assertThat(session.estimatedTimeFor(5)).isEqualTo(at(10, 55));
    }

    @Test
    void issuesNumbersInOrderUntilFull() {
        Session session = openSession(SessionType.PHYSICAL, 2);

        assertThat(session.issueNextNumber()).isEqualTo(1);
        assertThat(session.issueNextNumber()).isEqualTo(2);
        assertThat(session.numbersLeft()).isZero();
        assertThatThrownBy(session::issueNextNumber)
                .isInstanceOf(ConflictException.class)
                .extracting(ex -> ((ConflictException) ex).getCode())
                .isEqualTo(ErrorCode.SESSION_FULL);
        assertThat(session.getLastIssuedNumber()).isEqualTo(2);
    }

    private static Session openSession(SessionType type, int maxPatients) {
        Session session = new Session(null, null, DATE, LocalTime.of(10, 0), LocalTime.of(12, 0),
                type, maxPatients, 10, new BigDecimal("2500.00"));
        session.setStatus(SessionStatus.OPEN);
        return session;
    }

    private static ZonedDateTime at(int hour, int minute) {
        return ZonedDateTime.of(DATE, LocalTime.of(hour, minute), TimeUtil.COLOMBO);
    }
}
