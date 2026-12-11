package lk.lankacare.medichannel.dto.report;

public record DoctorCountDto(
        Long doctorId,
        String name,
        long appointments) {
}
