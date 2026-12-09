package lk.lankacare.medichannel.entity.enums;

/** Appointment life cycle. The allowed moves are BR-08; anything else is a 409. */
public enum AppointmentStatus {
    BOOKED,
    ARRIVED,
    IN_CONSULTATION,
    COMPLETED,
    NO_SHOW,
    CANCELLED;

    public boolean canTransitionTo(AppointmentStatus next, SessionType type) {
        if (next == null || type == null) {
            return false;
        }
        return switch (this) {
            // Physical patients check in at reception first; online patients go straight in.
            case BOOKED -> (next == ARRIVED && type == SessionType.PHYSICAL)
                    || (next == IN_CONSULTATION && type == SessionType.ONLINE)
                    || next == NO_SHOW
                    || next == CANCELLED;
            case ARRIVED -> next == IN_CONSULTATION || next == NO_SHOW || next == CANCELLED;
            case IN_CONSULTATION -> next == COMPLETED;
            case COMPLETED, NO_SHOW, CANCELLED -> false;
        };
    }
}
