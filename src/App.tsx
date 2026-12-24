import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { I18nProvider } from "./hooks/useI18n";
import { isLang } from "./lib/i18n";
import { langPath, startLang } from "./lib/langPath";
import { lazy, Suspense } from "react";
import { AppTabs } from "./components/AppTabs";
import Index from "./pages/Index";
import MensaPage from "./pages/MensaPage";
import NotFound from "./pages/NotFound";
import YourPage from "./pages/YourPage";
import { InitialStateProvider, type InitialState } from "./ssr/initialState";

// Loaded only when visited, so the start page doesn't download the how-it-works animation library (GSAP).
const Technical = lazy(() => import("./pages/Technical"));

/** The data store of one visit, filled with what the server already loaded. The server needs a new one per request. */
export function createQueryClient(initial: InitialState | null): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });
  if (!initial) return client;
  client.setQueryData(["picker-enabled"], initial.isPickerEnabled);
  if (initial.menu) client.setQueryData(["menu", initial.menu.day], initial.menu.data, { updatedAt: initial.menu.loadedAt });
  return client;
}

/** An address without a language ("/", old "/how-it-works" links) moves to the start language, keeping day and dish. */
function ToDefaultLang() {
  const { pathname, search, hash } = useLocation();
  return <Navigate replace to={`${langPath(startLang(), pathname)}${search}${hash}`} />;
}

/** Pages exist under /en and /de only; any other first part is a missing page. */
function LangPages() {
  const { lang } = useParams();
  if (!isLang(lang)) return <NotFound />;
  return (
    <>
      <Outlet />
      <AppTabs />
    </>
  );
}

interface AppProps {
  queryClient: QueryClient;
  initial: InitialState | null;
}

/** Everything below the router. The browser wraps it in BrowserRouter, the server in StaticRouter. */
const App = ({ queryClient, initial }: AppProps) => (
  <QueryClientProvider client={queryClient}>
    <InitialStateProvider value={initial}>
      <I18nProvider>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<ToDefaultLang />} />
            <Route path="/how-it-works" element={<ToDefaultLang />} />
            <Route path="/you" element={<ToDefaultLang />} />
            <Route path="/:lang" element={<LangPages />}>
              <Route index element={<Index />} />
              <Route path="mensa/:slug" element={<MensaPage />} />
              <Route path="how-it-works" element={<Technical />} />
              <Route path="you" element={<YourPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </I18nProvider>
    </InitialStateProvider>
  </QueryClientProvider>
);

export default App;
