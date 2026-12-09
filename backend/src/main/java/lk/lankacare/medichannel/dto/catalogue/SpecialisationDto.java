package lk.lankacare.medichannel.dto.catalogue;

/** Immutable specialisation data for public and manager catalogue views. */
public record SpecialisationDto(Long id, String name, String description, boolean active) {
}
