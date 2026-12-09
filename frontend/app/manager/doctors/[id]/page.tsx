import { notFound } from "next/navigation";
import { EditDoctorManager } from "@/components/catalogue/DoctorForm";

export const dynamic = "force-dynamic";

type DoctorPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditDoctorPage({ params }: DoctorPageProps) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return <EditDoctorManager id={id} />;
}
