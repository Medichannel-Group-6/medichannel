package lk.lankacare.medichannel.common.util;

import java.time.ZoneId;

public final class TimeUtil {

    /** The hospital's time zone. Every date and time in the system is interpreted in it. */
    public static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");

    private TimeUtil() {
    }
}
