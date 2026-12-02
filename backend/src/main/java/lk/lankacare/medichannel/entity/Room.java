package lk.lankacare.medichannel.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "rooms")
public class Room extends BaseEntity {

    @Column(nullable = false, length = 20, unique = true)
    private String code;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(length = 20)
    private String floor;

    @Column(nullable = false)
    private boolean active = true;

    public Room(String code, String name, String floor) {
        this.code = code;
        this.name = name;
        this.floor = floor;
    }
}
