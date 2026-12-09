package lk.lankacare.medichannel.dto.catalogue;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import lk.lankacare.medichannel.entity.enums.SessionType;

/** Immutable query parameters for the public doctor directory and its cache key. */
public record PublicDoctorSearch(
        @Size(max = 120) String name,
        @Positive Long specialisationId,
        LocalDate date,
        SessionType type,
        @Min(0) Integer page,
        @Min(1) @Max(100) Integer size) {

    public int pageOrDefault() {
        return page == null ? 0 : page;
    }

    public int sizeOrDefault() {
        return size == null ? 12 : size;
    }
}
