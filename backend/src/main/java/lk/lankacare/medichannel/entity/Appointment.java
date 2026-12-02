package lk.lankacare.medichannel.entity;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import org.hibernate.annotations.UpdateTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.crypto.EncryptedStringConverter;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.PaymentMethod;
import lk.lankacare.medichannel.entity.enums.PaymentStatus;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A booked number in a session. reason is medical data: encrypted, patient and doctor only. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "appointments")
public class Appointment extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "session_id", nullable = false)
    private Session session;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "patient_id", nullable = false)
    private Patient patient;

    @Column(name = "appointment_number", nullable = false)
    private int appointmentNumber;

    @Column(name = "booking_ref", nullable = false, length = 12, unique = true)
    private String bookingRef;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "reason_enc")
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AppointmentStatus status = AppointmentStatus.BOOKED;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 10)
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", length = 10)
    private PaymentMethod paymentMethod;

    @Column(name = "paid_amount", precision = 10, scale = 2)
    private BigDecimal paidAmount;

    @Column(name = "paid_at")
    private OffsetDateTime paidAt;

    @Column(name = "arrived_at")
    private OffsetDateTime arrivedAt;

    @Column(name = "called_at")
    private OffsetDateTime calledAt;

    @Column(name = "completed_at")
    private OffsetDateTime completedAt;

    @Column(name = "cancelled_at")
    private OffsetDateTime cancelledAt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booked_by_user_id", nullable = false)
    private User bookedBy;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public Appointment(Session session, Patient patient, int appointmentNumber, String bookingRef,
                       String reason, User bookedBy) {
        this.session = session;
        this.patient = patient;
        this.appointmentNumber = appointmentNumber;
        this.bookingRef = bookingRef;
        this.reason = reason;
        this.bookedBy = bookedBy;
    }

    /** BR-08: moves to the next status or throws 409 INVALID_STATUS_TRANSITION. */
    public void changeStatus(AppointmentStatus next, OffsetDateTime now) {
        if (!status.canTransitionTo(next, session.getSessionType())) {
            throw new ConflictException(ErrorCode.INVALID_STATUS_TRANSITION);
        }
        status = next;
        switch (next) {
            case ARRIVED -> arrivedAt = now;
            case IN_CONSULTATION -> calledAt = now;
            case COMPLETED -> completedAt = now;
            case CANCELLED -> cancelledAt = now;
            default -> {
                // NO_SHOW keeps its other timestamps as they were.
            }
        }
    }

    /** Sets the payment fields together, as the ck_appointments_payment check requires. */
    public void markPaid(PaymentMethod method, BigDecimal amount, OffsetDateTime now) {
        paymentStatus = PaymentStatus.PAID;
        paymentMethod = method;
        paidAmount = amount;
        paidAt = now;
    }
}
