package lk.lankacare.medichannel.dto.session;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lk.lankacare.medichannel.entity.enums.SessionType;

/** Validated fields used to create or update a manager session. */
public record SessionRequest(
        @NotNull @Positive Long doctorId,
        @Positive Long roomId,
        @NotNull LocalDate sessionDate,
        @NotNull LocalTime startTime,
        @NotNull LocalTime endTime,
        @NotNull SessionType sessionType,
        @NotNull @Min(1) @Max(60) Integer maxPatients,
        @NotNull @Min(5) @Max(30) Integer minutesPerPatient,
        @DecimalMin("0.00") @Digits(integer = 8, fraction = 2) BigDecimal fee) {

    @AssertTrue(message = "End time must be after start time.")
    public boolean isTimeRangeValid() {
        return startTime == null || endTime == null || endTime.isAfter(startTime);
    }

    @AssertTrue(message = "Physical sessions require a room; online sessions must not have one.")
    public boolean isRoomConfigurationValid() {
        if (sessionType == null) return true;
        return sessionType == SessionType.PHYSICAL ? roomId != null : roomId == null;
    }
}
