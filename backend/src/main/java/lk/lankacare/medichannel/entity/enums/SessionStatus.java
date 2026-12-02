package lk.lankacare.medichannel.entity.enums;

public enum SessionStatus {
    /** Created by a manager; patients cannot book yet. */
    SCHEDULED,
    /** Booking is open (until BR-05 closes it). */
    OPEN,
    IN_PROGRESS,
    COMPLETED,
    CANCELLED
}
