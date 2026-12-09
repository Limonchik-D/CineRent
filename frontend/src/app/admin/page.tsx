import { CineHeader } from "@/components/layout/cine-header";
import { Footer } from "@/components/layout/footer";
import { AdminView } from "@/components/admin/admin-view";

export default function AdminPage() {
  return (
    <>
      <CineHeader />
      <main id="main-content" className="flex-1">
        <AdminView />
      </main>
      <Footer />
    </>
  );
}
