package lk.lankacare.medichannel.entity;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import org.hibernate.annotations.UpdateTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lk.lankacare.medichannel.crypto.EncryptedLocalDateConverter;
import lk.lankacare.medichannel.crypto.EncryptedStringConverter;
import lk.lankacare.medichannel.entity.enums.Gender;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Patient personal data, all encrypted at rest. user is null for walk-in patients. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "patients")
public class Patient extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = true)
    @JoinColumn(name = "user_id", unique = true)
    private User user;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "full_name_enc", nullable = false)
    private String fullName;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "nic_enc", nullable = false)
    private String nic;

    @Column(name = "nic_hash", nullable = false, length = 64, unique = true)
    private String nicHash;

    @Convert(converter = EncryptedLocalDateConverter.class)
    @Column(name = "date_of_birth_enc", nullable = false)
    private LocalDate dateOfBirth;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Gender gender;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "phone_enc", nullable = false)
    private String phone;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "address_enc", nullable = false)
    private String address;

    @Column(name = "walk_in", nullable = false)
    private boolean walkIn;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public Patient(User user, String fullName, String nic, String nicHash, LocalDate dateOfBirth,
                   Gender gender, String phone, String address, boolean walkIn) {
        this.user = user;
        this.fullName = fullName;
        this.nic = nic;
        this.nicHash = nicHash;
        this.dateOfBirth = dateOfBirth;
        this.gender = gender;
        this.phone = phone;
        this.address = address;
        this.walkIn = walkIn;
    }
}
