package lk.lankacare.medichannel.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.catalogue.PublicDoctorDto;
import lk.lankacare.medichannel.dto.catalogue.PublicDoctorSearch;
import lk.lankacare.medichannel.entity.Doctor;
import lk.lankacare.medichannel.entity.enums.FeedbackStatus;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.repository.DoctorRepository;
import lk.lankacare.medichannel.repository.DoctorRepository.PublicDoctorNextSession;
import lk.lankacare.medichannel.repository.DoctorRepository.PublicDoctorRating;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Queries active public doctor profiles, approved ratings, and session availability. */
@Service
public class PublicDoctorService {

    private static final List<SessionStatus> LISTED_SESSION_STATUSES = List.of(
            SessionStatus.SCHEDULED, SessionStatus.OPEN, SessionStatus.IN_PROGRESS);

    private final DoctorRepository doctorRepository;
    private final Clock clock;

    public PublicDoctorService(DoctorRepository doctorRepository, Clock clock) {
        this.doctorRepository = doctorRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = "publicDoctors", key = "#p0")
    public PageResponse<PublicDoctorDto> search(PublicDoctorSearch search) {
        String name = search.name() == null || search.name().isBlank()
                ? null
                : search.name().trim();
        Page<Doctor> doctors = doctorRepository.searchPublicDoctors(
                name,
                search.specialisationId(),
                search.date(),
                search.type(),
                LISTED_SESSION_STATUSES,
                PageRequest.of(search.pageOrDefault(), search.sizeOrDefault()));
        List<Long> doctorIds = doctors.getContent().stream()
                .map(Doctor::getId)
                .toList();

        Map<Long, PublicDoctorRating> ratings = loadRatings(doctorIds);
        Map<Long, LocalDate> nextSessionDates = loadNextSessionDates(
                doctorIds, search.date(), search.type());

        return PageResponse.of(doctors, doctor -> toDto(
                doctor,
                ratings.get(doctor.getId()),
                nextSessionDates.get(doctor.getId())));
    }

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = "publicDoctor", key = "#p0")
    public PublicDoctorDto get(Long doctorId) {
        Doctor doctor = doctorRepository.findByIdAndActiveTrue(doctorId)
                .orElseThrow(NotFoundException::new);
        List<Long> doctorIds = List.of(doctor.getId());

        return toDto(
                doctor,
                loadRatings(doctorIds).get(doctor.getId()),
                loadNextSessionDates(doctorIds, null, null).get(doctor.getId()));
    }

    private Map<Long, PublicDoctorRating> loadRatings(List<Long> doctorIds) {
        if (doctorIds.isEmpty()) return Map.of();
        return doctorRepository.findApprovedRatingSummaries(doctorIds, FeedbackStatus.APPROVED)
                .stream()
                .collect(Collectors.toMap(PublicDoctorRating::getDoctorId, rating -> rating));
    }

    private Map<Long, LocalDate> loadNextSessionDates(
            List<Long> doctorIds,
            LocalDate requestedDate,
            lk.lankacare.medichannel.entity.enums.SessionType type) {
        if (doctorIds.isEmpty()) return Map.of();
        return doctorRepository.findNextSessionDates(
                        doctorIds,
                        LISTED_SESSION_STATUSES,
                        LocalDate.now(clock),
                        requestedDate,
                        type)
                .stream()
                .collect(Collectors.toMap(
                        PublicDoctorNextSession::getDoctorId,
                        PublicDoctorNextSession::getNextSessionDate));
    }

    private static PublicDoctorDto toDto(
            Doctor doctor,
            PublicDoctorRating rating,
            LocalDate nextSessionDate) {
        BigDecimal averageRating = rating == null || rating.getAverageRating() == null
                ? null
                : BigDecimal.valueOf(rating.getAverageRating()).setScale(1, RoundingMode.HALF_UP);
        long ratingCount = rating == null ? 0 : rating.getRatingCount();

        return new PublicDoctorDto(
                doctor.getId(),
                doctor.getFullName(),
                doctor.getSpecialisation().getId(),
                doctor.getSpecialisation().getName(),
                doctor.getQualifications(),
                doctor.getFee(),
                doctor.getBio(),
                averageRating,
                ratingCount,
                nextSessionDate);
    }
}
