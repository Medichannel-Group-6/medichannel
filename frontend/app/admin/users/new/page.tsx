import { CreateStaffForm } from "@/components/admin/CreateStaffForm";

export const dynamic = "force-dynamic";

export default function NewStaffAccountPage() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">New staff account</h2>
        <p className="mt-1 text-sm text-slate-600">Create a doctor or manager account with a temporary password.</p>
      </div>
      <CreateStaffForm />
    </div>
  );
}
