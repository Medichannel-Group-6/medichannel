package lk.lankacare.medichannel.dto.patient;

import java.time.LocalDate;

import lk.lankacare.medichannel.entity.enums.Gender;

public record ProfileDto(
        String fullName,
        String nic,
        LocalDate dateOfBirth,
        Gender gender,
        String phone,
        String email,
        String address) {
}
