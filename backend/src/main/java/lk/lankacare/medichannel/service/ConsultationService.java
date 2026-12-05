package lk.lankacare.medichannel.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.ForbiddenException;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.dto.consultation.ConsultationDto;
import lk.lankacare.medichannel.dto.consultation.NotesRequest;
import lk.lankacare.medichannel.dto.queue.QueueActionResultDto;
import lk.lankacare.medichannel.entity.Consultation;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.AuditAction;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.repository.ConsultationRepository;
import lk.lankacare.medichannel.security.AuthUser;

/**
 * Consultation access, encrypted medical notes, and completion workflow (BR-09).
 * MANAGER and ADMIN can never read consultation details; every valid read is audited.
 */
@Service
public class ConsultationService {

    private final ConsultationRepository consultationRepository;
    private final AuditService auditService;
    private final QueueService queueService;

    public ConsultationService(ConsultationRepository consultationRepository,
                               AuditService auditService,
                               QueueService queueService) {
        this.consultationRepository = consultationRepository;
        this.auditService = auditService;
        this.queueService = queueService;
    }

    @Transactional(readOnly = true)
    public ConsultationDto get(AuthUser user, Long id) {
        rejectNonParticipantRoles(user);
        Consultation consultation = consultationRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Consultation not found."));
        return openAudited(user, consultation);
    }

    @Transactional(readOnly = true)
    public ConsultationDto getByAppointment(AuthUser user, Long appointmentId) {
        rejectNonParticipantRoles(user);
        Consultation consultation = consultationRepository.findByAppointmentId(appointmentId)
                .orElseThrow(() -> new NotFoundException("Consultation not found."));
        return openAudited(user, consultation);
    }

    @Transactional
    public ConsultationDto updateNotes(AuthUser doctor, Long id, NotesRequest request) {
        Consultation consultation = consultationRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Consultation not found."));
        verifyTreatingDoctor(doctor, consultation);
        if (!consultation.isOpen()) {
            throw new ConflictException(ErrorCode.CONSULTATION_CLOSED);
        }

        consultation.setDiagnosis(blankToNull(request.diagnosis()));
        consultation.setAdvice(blankToNull(request.advice()));
        consultation.setPrescription(blankToNull(request.prescription()));
        return ConsultationDto.from(consultation);
    }

    @Transactional
    public QueueActionResultDto end(AuthUser doctor, Long id) {
        Consultation consultation = consultationRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Consultation not found."));
        verifyTreatingDoctor(doctor, consultation);
        return queueService.complete(doctor, consultation.getAppointment().getId());
    }

    private ConsultationDto openAudited(AuthUser user, Consultation consultation) {
        if (!isParticipant(user, consultation)) {
            throw new ForbiddenException();
        }
        auditService.record(AuditAction.CONSULTATION_OPENED, user.id(), user.role(),
                "CONSULTATION", consultation.getId(), null);
        return ConsultationDto.from(consultation);
    }

    private static void rejectNonParticipantRoles(AuthUser user) {
        if (user == null || (user.role() != Role.DOCTOR && user.role() != Role.CUSTOMER)) {
            throw new ForbiddenException();
        }
    }

    private static boolean isParticipant(AuthUser user, Consultation consultation) {
        if (user.role() == Role.DOCTOR) {
            return consultation.getDoctor().getUser().getId().equals(user.id());
        }
        if (user.role() == Role.CUSTOMER) {
            User patientUser = consultation.getPatient().getUser();
            return patientUser != null && patientUser.getId().equals(user.id());
        }
        return false;
    }

    private static void verifyTreatingDoctor(AuthUser doctor, Consultation consultation) {
        if (doctor == null || doctor.role() != Role.DOCTOR
                || !consultation.getDoctor().getUser().getId().equals(doctor.id())) {
            throw new ForbiddenException();
        }
    }

    private static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
