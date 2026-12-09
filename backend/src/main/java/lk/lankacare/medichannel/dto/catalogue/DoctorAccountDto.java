package lk.lankacare.medichannel.dto.catalogue;

/** Unlinked doctor login account available for a manager to profile. */
public record DoctorAccountDto(Long userId, String displayName, String email) {
}
