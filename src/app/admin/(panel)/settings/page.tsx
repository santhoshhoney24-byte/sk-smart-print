import ChangePassword from "@/components/ChangePassword";
import IntakeToggle from "@/components/IntakeToggle";

export default function SettingsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-5 px-3 py-5 sm:px-6">
      <IntakeToggle />
      <ChangePassword />
    </main>
  );
}
