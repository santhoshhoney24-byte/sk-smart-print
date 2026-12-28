import SiteHeader from "@/components/SiteHeader";
import UploadForm from "@/components/UploadForm";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-5 sm:px-6">
        <UploadForm />
      </main>
    </>
  );
}
