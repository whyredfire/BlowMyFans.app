import { Changelog } from "./components/changelog.tsx";
import { Details } from "./components/details.tsx";
import { Download } from "./components/download.tsx";
import { Footer } from "./components/footer.tsx";
import { Header } from "./components/header.tsx";
import { Hero } from "./components/hero.tsx";
import { Modes } from "./components/modes.tsx";

export const App = () => (
  <>
    <Header />
    <main>
      <Hero />
      <Modes />
      <Details />
      <Changelog />
      <Download />
    </main>
    <Footer />
  </>
);
