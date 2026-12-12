import type { Appointment, AppointmentWire } from "@/lib/types/appointment";

export function mapAppointment(value: AppointmentWire): Appointment {
  const doctor = {
    fullName: value.doctorName,
    specialisation: value.specialisationName ?? "",
    fee: value.fee,
  };
  return {
    id: value.id,
    sessionId: value.sessionId,
    appointmentNumber: value.appointmentNumber,
    bookingRef: value.bookingRef,
    status: value.status,
    paymentStatus: value.paymentStatus,
    reason: value.reason,
    estimatedTime: value.estimatedTime,
    createdAt: value.createdAt,
    canCancel: value.canCancel,
    canGiveFeedback: value.canGiveFeedback,
    patientsBefore: value.patientsBefore,
    doctor,
    session: {
      id: value.sessionId,
      doctor,
      sessionDate: value.sessionDate,
      startTime: value.startTime,
      sessionType: value.sessionType,
      status: value.sessionStatus ?? "SCHEDULED",
      fee: value.fee ?? 0,
      nowServingNumber: value.nowServing,
      room: value.roomName,
    },
  };
}
