package lk.lankacare.medichannel.common.util;

import jakarta.servlet.http.HttpServletRequest;

public final class ClientIp {

    /** Matches audit_logs.ip_address VARCHAR(45), long enough for any IPv6 address. */
    private static final int MAX_LENGTH = 45;

    private ClientIp() {
    }

    /**
     * Client address for audit logs. Behind Render and Vercel the real client is the first
     * X-Forwarded-For entry; without a proxy it is the socket address.
     */
    public static String from(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        String ip = (forwarded != null && !forwarded.isBlank())
                ? forwarded.split(",")[0].trim()
                : request.getRemoteAddr();
        if (ip == null || ip.isBlank()) {
            return null;
        }
        return ip.length() > MAX_LENGTH ? ip.substring(0, MAX_LENGTH) : ip;
    }
}
