package lk.lankacare.medichannel.entity;

import static lk.lankacare.medichannel.entity.enums.AppointmentStatus.ARRIVED;
import static lk.lankacare.medichannel.entity.enums.AppointmentStatus.BOOKED;
import static lk.lankacare.medichannel.entity.enums.AppointmentStatus.CANCELLED;
import static lk.lankacare.medichannel.entity.enums.AppointmentStatus.COMPLETED;
import static lk.lankacare.medichannel.entity.enums.AppointmentStatus.IN_CONSULTATION;
import static lk.lankacare.medichannel.entity.enums.AppointmentStatus.NO_SHOW;
import static lk.lankacare.medichannel.entity.enums.SessionType.ONLINE;
import static lk.lankacare.medichannel.entity.enums.SessionType.PHYSICAL;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

import org.junit.jupiter.api.Test;

import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

class AppointmentStatusTest {

    @Test
    void allowedTransitions() {
        assertThat(BOOKED.canTransitionTo(ARRIVED, PHYSICAL)).isTrue();
        assertThat(BOOKED.canTransitionTo(IN_CONSULTATION, ONLINE)).isTrue();
        assertThat(ARRIVED.canTransitionTo(IN_CONSULTATION, PHYSICAL)).isTrue();
        assertThat(IN_CONSULTATION.canTransitionTo(COMPLETED, PHYSICAL)).isTrue();
        assertThat(IN_CONSULTATION.canTransitionTo(COMPLETED, ONLINE)).isTrue();
        assertThat(BOOKED.canTransitionTo(NO_SHOW, PHYSICAL)).isTrue();
        assertThat(BOOKED.canTransitionTo(NO_SHOW, ONLINE)).isTrue();
        assertThat(ARRIVED.canTransitionTo(NO_SHOW, PHYSICAL)).isTrue();
        assertThat(BOOKED.canTransitionTo(CANCELLED, PHYSICAL)).isTrue();
        assertThat(BOOKED.canTransitionTo(CANCELLED, ONLINE)).isTrue();
        assertThat(ARRIVED.canTransitionTo(CANCELLED, PHYSICAL)).isTrue();
    }

    @Test
    void typeSpecificMovesAreRejectedForTheOtherType() {
        assertThat(BOOKED.canTransitionTo(ARRIVED, ONLINE)).isFalse();
        assertThat(BOOKED.canTransitionTo(IN_CONSULTATION, PHYSICAL)).isFalse();
    }

    @Test
    void forbiddenTransitions() {
        assertThat(BOOKED.canTransitionTo(COMPLETED, PHYSICAL)).isFalse();
        assertThat(IN_CONSULTATION.canTransitionTo(NO_SHOW, ONLINE)).isFalse();
        assertThat(COMPLETED.canTransitionTo(BOOKED, PHYSICAL)).isFalse();
        assertThat(CANCELLED.canTransitionTo(BOOKED, ONLINE)).isFalse();
        assertThat(NO_SHOW.canTransitionTo(ARRIVED, PHYSICAL)).isFalse();
        for (AppointmentStatus status : AppointmentStatus.values()) {
            assertThat(status.canTransitionTo(status, PHYSICAL)).as(status + " to itself").isFalse();
        }
    }

    @Test
    void changeStatusSetsTimestampsAndRejectsInvalidMoves() {
        OffsetDateTime now = OffsetDateTime.parse("2026-12-04T10:05:00+05:30");
        Appointment appointment = appointmentIn(PHYSICAL);

        appointment.changeStatus(ARRIVED, now);
        assertThat(appointment.getStatus()).isEqualTo(ARRIVED);
        assertThat(appointment.getArrivedAt()).isEqualTo(now);

        appointment.changeStatus(IN_CONSULTATION, now.plusMinutes(5));
        assertThat(appointment.getCalledAt()).isEqualTo(now.plusMinutes(5));

        assertThatThrownBy(() -> appointment.changeStatus(CANCELLED, now))
                .isInstanceOf(ConflictException.class);
        assertThat(appointment.getStatus()).isEqualTo(IN_CONSULTATION);
    }

    @Test
    void arrivedAppointmentCanBeCancelled() {
        OffsetDateTime now = OffsetDateTime.parse("2026-12-04T10:05:00+05:30");
        Appointment appointment = appointmentIn(PHYSICAL);

        appointment.changeStatus(ARRIVED, now);
        appointment.changeStatus(CANCELLED, now.plusMinutes(5));

        assertThat(appointment.getStatus()).isEqualTo(CANCELLED);
        assertThat(appointment.getCancelledAt()).isEqualTo(now.plusMinutes(5));
    }

    private static Appointment appointmentIn(SessionType type) {
        Session session = new Session(null, null, LocalDate.of(2026, 12, 4), LocalTime.of(10, 0),
                LocalTime.of(12, 0), type, 20, 10, new BigDecimal("2500.00"));
        return new Appointment(session, null, 1, "MC7K4QH2PX", null, null);
    }
}
