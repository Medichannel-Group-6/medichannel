package lk.lankacare.medichannel.dto.reception;

public record PatientLookupDto(
        Long id,
        String fullName,
        String nic,
        String phone,
        boolean walkIn,
        boolean hasAccount) {
}
