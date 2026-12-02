package lk.lankacare.medichannel.entity;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import org.hibernate.annotations.UpdateTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Public doctor profile. full_name is public, so it is not encrypted. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "doctors")
public class Doctor extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "slmc_reg_no", nullable = false, length = 20, unique = true)
    private String slmcRegNo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "specialisation_id", nullable = false)
    private Specialisation specialisation;

    @Column(nullable = false, length = 255)
    private String qualifications;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal fee;

    @Column(length = 1000)
    private String bio;

    @Column(nullable = false)
    private boolean active = true;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public Doctor(User user, String fullName, String slmcRegNo, Specialisation specialisation,
                  String qualifications, BigDecimal fee, String bio) {
        this.user = user;
        this.fullName = fullName;
        this.slmcRegNo = slmcRegNo;
        this.specialisation = specialisation;
        this.qualifications = qualifications;
        this.fee = fee;
        this.bio = bio;
    }
}
