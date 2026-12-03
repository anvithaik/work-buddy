import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";

// "(site)" is a route group: the brackets mean it does NOT appear in the URL.
// It lets all normal pages share the navbar + footer.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <main className="flex flex-1 flex-col">{children}</main>
      <Footer />
    </>
  );
}
