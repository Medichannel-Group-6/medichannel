import { ApiError } from "@/lib/api";
import { mapAppointment } from "@/lib/appointment-mappers";
import { serverApi } from "@/lib/server-api";
import type {
  Appointment,
  AppointmentWire,
  Feedback,
  PageResponse,
  ReceptionEntry,
} from "@/lib/types/appointment";

type InitialResult<T> = { initialData?: T; initialError?: string };

function errorMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : "The service is not available right now. Please try again.";
}

export async function loadMember3Data<T>(path: string): Promise<InitialResult<T>> {
  try {
    return { initialData: await serverApi<T>(path, { cache: "no-store" }) };
  } catch (error) {
    return { initialError: errorMessage(error) };
  }
}

export async function loadMember3Appointments(
  scope: "upcoming" | "past",
): Promise<InitialResult<Appointment[]>> {
  try {
    const page = await serverApi<PageResponse<AppointmentWire>>(`/patient/appointments?scope=${scope}`, {
      cache: "no-store",
    });
    return { initialData: page.content.map(mapAppointment) };
  } catch (error) {
    return { initialError: errorMessage(error) };
  }
}

export async function loadMember3AllAppointments(): Promise<InitialResult<Appointment[]>> {
  const [upcoming, past] = await Promise.all([
    loadMember3Appointments("upcoming"),
    loadMember3Appointments("past"),
  ]);
  if (upcoming.initialError || past.initialError) {
    return { initialError: upcoming.initialError ?? past.initialError };
  }
  return { initialData: [...(upcoming.initialData ?? []), ...(past.initialData ?? [])] };
}

export async function loadMember3Appointment(id: string): Promise<InitialResult<Appointment>> {
  try {
    const appointment = await serverApi<AppointmentWire>(
      `/patient/appointments/${encodeURIComponent(id)}`,
      { cache: "no-store" },
    );
    return { initialData: mapAppointment(appointment) };
  } catch (error) {
    return { initialError: errorMessage(error) };
  }
}

export async function loadMember3FeedbackCandidates(): Promise<
  InitialResult<{ appointments: Appointment[] }>
> {
  const page = await loadMember3Appointments("past");
  if (page.initialError) return { initialError: page.initialError };
  try {
    const completed = (page.initialData ?? []).filter((item) => item.status === "COMPLETED");
    const details = await Promise.all(
      completed.map((item) =>
        serverApi<AppointmentWire>(`/patient/appointments/${item.id}`, { cache: "no-store" }),
      ),
    );
    return {
      initialData: {
        appointments: details.map(mapAppointment).filter((item) => item.canGiveFeedback),
      },
    };
  } catch (error) {
    return { initialError: errorMessage(error) };
  }
}

export async function loadManagerReception(): Promise<InitialResult<ReceptionEntry[]>> {
  try {
    const page = await serverApi<
      PageResponse<{
        id: number;
        appointmentNumber: number;
        bookingRef: string;
        status: ReceptionEntry["status"];
        paymentStatus: ReceptionEntry["paymentStatus"];
        paymentMethod?: ReceptionEntry["paymentMethod"];
        paidAmount?: number | null;
        fee: number;
        sessionId: number;
        sessionDate: string;
        patientName: string;
        doctorName: string;
        sessionType: ReceptionEntry["sessionType"];
        startTime: string;
      }>
    >("/manager/reception/appointments", { cache: "no-store" });
    return {
      initialData: page.content.map((item) => ({
        id: item.id,
        appointmentNumber: item.appointmentNumber,
        bookingRef: item.bookingRef,
        status: item.status,
        paymentStatus: item.paymentStatus,
        paymentMethod: item.paymentMethod,
        paidAmount: item.paidAmount,
        fee: item.fee,
        sessionId: item.sessionId,
        sessionDate: item.sessionDate,
        patientName: item.patientName,
        doctorName: item.doctorName,
        sessionType: item.sessionType,
        sessionTime: item.startTime,
      })),
    };
  } catch (error) {
    return { initialError: errorMessage(error) };
  }
}

export async function loadManagerFeedback(): Promise<InitialResult<Feedback[]>> {
  try {
    const page = await serverApi<PageResponse<Feedback>>("/manager/feedback?status=PENDING", {
      cache: "no-store",
    });
    return { initialData: page.content };
  } catch (error) {
    return { initialError: errorMessage(error) };
  }
}
