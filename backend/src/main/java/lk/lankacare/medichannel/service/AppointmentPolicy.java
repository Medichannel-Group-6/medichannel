package lk.lankacare.medichannel.service;

import java.time.ZonedDateTime;

import org.springframework.stereotype.Component;

import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.PaymentStatus;

@Component
public class AppointmentPolicy {

    public boolean canPatientCancel(Appointment appointment, ZonedDateTime now) {
        return appointment.getStatus() == AppointmentStatus.BOOKED
                && appointment.getPaymentStatus() == PaymentStatus.PENDING
                && !now.isAfter(appointment.getSession().startDateTime().minusHours(3));
    }

    public ErrorCode reasonCannotCancel(Appointment appointment, ZonedDateTime now) {
        if (appointment.getStatus() != AppointmentStatus.BOOKED
                || appointment.getPaymentStatus() != PaymentStatus.PENDING) {
            return ErrorCode.CANCEL_NOT_ALLOWED;
        }
        if (now.isAfter(appointment.getSession().startDateTime().minusHours(3))) {
            return ErrorCode.CANCEL_WINDOW_PASSED;
        }
        return null;
    }
}
