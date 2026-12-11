package lk.lankacare.medichannel.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;

import org.junit.jupiter.api.Test;

import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.PaymentMethod;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.service.AppointmentPolicy;

class AppointmentPolicyTest {

    private static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");
    private final AppointmentPolicy policy = new AppointmentPolicy();

    @Test
    void allowsCancellationBeforeThreeHourBoundary() {
        Appointment appointment = appointment();

        assertTrue(policy.canPatientCancel(appointment,
                ZonedDateTime.of(2026, 12, 1, 8, 59, 0, 0, COLOMBO)));
        assertNull(policy.reasonCannotCancel(appointment,
                ZonedDateTime.of(2026, 12, 1, 8, 59, 0, 0, COLOMBO)));
    }

    @Test
    void rejectsCancellationAfterThreeHourBoundary() {
        Appointment appointment = appointment();

        assertFalse(policy.canPatientCancel(appointment,
                ZonedDateTime.of(2026, 12, 1, 9, 1, 0, 0, COLOMBO)));
        assertEquals(ErrorCode.CANCEL_WINDOW_PASSED, policy.reasonCannotCancel(appointment,
                ZonedDateTime.of(2026, 12, 1, 9, 1, 0, 0, COLOMBO)));
    }

    @Test
    void rejectsPaidOrArrivedAppointments() {
        Appointment paid = appointment();
        paid.markPaid(PaymentMethod.CASH, BigDecimal.ZERO, ZonedDateTime.now(COLOMBO).toOffsetDateTime());
        Appointment arrived = appointment();
        arrived.setStatus(AppointmentStatus.ARRIVED);

        assertEquals(ErrorCode.CANCEL_NOT_ALLOWED,
                policy.reasonCannotCancel(paid, ZonedDateTime.of(2026, 12, 1, 8, 0, 0, 0, COLOMBO)));
        assertEquals(ErrorCode.CANCEL_NOT_ALLOWED,
                policy.reasonCannotCancel(arrived, ZonedDateTime.of(2026, 12, 1, 8, 0, 0, 0, COLOMBO)));
    }

    private static Appointment appointment() {
        Session session = new Session(null, null, LocalDate.of(2026, 12, 1), LocalTime.of(12, 0),
                LocalTime.of(13, 0), SessionType.PHYSICAL, 10, 10, BigDecimal.ZERO);
        return new Appointment(session, null, 1, "MC23456789", null, null);
    }
}
