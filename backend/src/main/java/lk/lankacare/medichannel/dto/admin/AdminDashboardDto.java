package lk.lankacare.medichannel.dto.admin;

import java.util.Map;

import lk.lankacare.medichannel.entity.enums.Role;

/** System overview for the admin home page. Counts only. */
public record AdminDashboardDto(
        Map<Role, Long> usersByRole,
        long activeCount,
        long inactiveCount,
        long lockedNow,
        long loginsLast24h,
        long failedLoginsLast24h) {
}
