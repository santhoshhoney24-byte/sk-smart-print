import LoginForm from "@/components/LoginForm";
import SiteHeader from "@/components/SiteHeader";

export default function LoginPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-3 py-10">
        <div className="overflow-hidden rounded-2xl border-2 border-gold bg-white shadow-xl">
          <div className="bg-navy px-5 py-4 text-white">
            <h2 className="text-base font-extrabold">Shop Dashboard</h2>
            <p className="text-[11px] text-gold">Admin sign in</p>
          </div>
          <LoginForm />
        </div>
      </main>
    </>
  );
}
