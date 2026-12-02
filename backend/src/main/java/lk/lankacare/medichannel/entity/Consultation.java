package lk.lankacare.medichannel.entity;

import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lk.lankacare.medichannel.crypto.EncryptedStringConverter;
import lk.lankacare.medichannel.entity.enums.ConsultationStatus;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** The consultation room for one appointment (BR-09). Notes are encrypted medical data. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "consultations")
public class Consultation extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "appointment_id", nullable = false, unique = true)
    private Appointment appointment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "doctor_id", nullable = false)
    private Doctor doctor;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "patient_id", nullable = false)
    private Patient patient;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private ConsultationStatus status = ConsultationStatus.OPEN;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "diagnosis_enc")
    private String diagnosis;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "advice_enc")
    private String advice;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "prescription_enc")
    private String prescription;

    @Column(name = "started_at", nullable = false)
    private OffsetDateTime startedAt;

    @Column(name = "ended_at")
    private OffsetDateTime endedAt;

    public Consultation(Appointment appointment, Doctor doctor, Patient patient, OffsetDateTime startedAt) {
        this.appointment = appointment;
        this.doctor = doctor;
        this.patient = patient;
        this.startedAt = startedAt;
    }

    public boolean isOpen() {
        return status == ConsultationStatus.OPEN;
    }

    /** After this the room is read-only (BR-09). */
    public void end(OffsetDateTime now) {
        status = ConsultationStatus.ENDED;
        endedAt = now;
    }
}
