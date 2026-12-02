package lk.lankacare.medichannel.dto.admin;

/** temporaryPassword is shown once to the admin and never stored or logged in plain text. */
public record CreateStaffResponse(AdminUserDto user, String temporaryPassword) {
}
