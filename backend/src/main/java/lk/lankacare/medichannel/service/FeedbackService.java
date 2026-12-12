package lk.lankacare.medichannel.service;

import java.time.Clock;
import java.time.OffsetDateTime;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.ApiException;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.ForbiddenException;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.feedback.FeedbackRequest;
import lk.lankacare.medichannel.dto.feedback.FeedbackStatusRequest;
import lk.lankacare.medichannel.dto.feedback.ManagerFeedbackDto;
import lk.lankacare.medichannel.dto.feedback.PublicFeedbackDto;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Feedback;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.FeedbackStatus;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.FeedbackRepository;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.AuthUser;

@Service
public class FeedbackService {

    private final FeedbackRepository feedbackRepository;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public FeedbackService(FeedbackRepository feedbackRepository, AppointmentRepository appointmentRepository,
                           PatientRepository patientRepository, UserRepository userRepository, Clock clock) {
        this.feedbackRepository = feedbackRepository;
        this.appointmentRepository = appointmentRepository;
        this.patientRepository = patientRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional
    public PublicFeedbackDto submit(AuthUser user, Long appointmentId, FeedbackRequest request) {
        var patient = patientRepository.findByUserId(user.id()).orElseThrow(NotFoundException::new);
        Appointment appointment = appointmentRepository.findDetailById(appointmentId).orElseThrow(NotFoundException::new);
        if (!patient.getId().equals(appointment.getPatient().getId())) {
            throw new ForbiddenException();
        }
        if (appointment.getStatus() != AppointmentStatus.COMPLETED) {
            throw new ConflictException(ErrorCode.FEEDBACK_NOT_ALLOWED);
        }
        if (feedbackRepository.existsByAppointmentId(appointmentId)) {
            throw new ConflictException(ErrorCode.FEEDBACK_EXISTS);
        }
        Feedback feedback = feedbackRepository.save(new Feedback(appointment, patient,
                appointment.getSession().getDoctor(), request.rating(), request.comment()));
        return toPublic(feedback);
    }

    @Transactional(readOnly = true)
    public PageResponse<PublicFeedbackDto> publicForDoctor(Long doctorId, Pageable pageable) {
        return PageResponse.of(feedbackRepository.findDoctorFeedback(doctorId, FeedbackStatus.APPROVED, pageable),
                FeedbackService::toPublic);
    }

    @Transactional(readOnly = true)
    public PageResponse<ManagerFeedbackDto> managerList(FeedbackStatus status, Pageable pageable) {
        Page<Feedback> page = status == null
                ? feedbackRepository.findAllForManager(pageable)
                : feedbackRepository.findFeedbackByStatus(status, pageable);
        return PageResponse.of(page, FeedbackService::toManager);
    }

    @Transactional
    @CacheEvict(cacheNames = {"publicDoctors", "publicDoctor"}, allEntries = true)
    public ManagerFeedbackDto moderate(Long feedbackId, FeedbackStatusRequest request, AuthUser manager) {
        FeedbackStatus status = request.status();
        if (status != FeedbackStatus.APPROVED && status != FeedbackStatus.HIDDEN && status != FeedbackStatus.DELETED) {
            throw new ApiException(ErrorCode.BAD_REQUEST, "Feedback may be approved, hidden or deleted.");
        }
        Feedback feedback = feedbackRepository.findById(feedbackId).orElseThrow(NotFoundException::new);
        feedback.setStatus(status);
        feedback.setModeratedAt(OffsetDateTime.now(clock));
        feedback.setModeratedBy(userRepository.findById(manager.id()).orElseThrow(NotFoundException::new));
        return toManager(feedback);
    }

    private static PublicFeedbackDto toPublic(Feedback feedback) {
        return new PublicFeedbackDto(feedback.getRating(), feedback.getComment(), feedback.getCreatedAt(),
                "Verified patient");
    }

    private static ManagerFeedbackDto toManager(Feedback feedback) {
        return new ManagerFeedbackDto(feedback.getId(), feedback.getDoctor().getFullName(), feedback.getRating(),
                feedback.getComment(), feedback.getStatus(), feedback.getCreatedAt(),
                feedback.getAppointment().getBookingRef());
    }
}
