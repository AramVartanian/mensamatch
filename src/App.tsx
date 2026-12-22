import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { I18nProvider } from "./hooks/useI18n";
import { isLang } from "./lib/i18n";
import { DEFAULT_LANG, langPath } from "./lib/langPath";
import { lazy, Suspense } from "react";
import Index from "./pages/Index";

// Loaded only when visited, so the start page doesn't download the how-it-works animation library (GSAP).
const Technical = lazy(() => import("./pages/Technical"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

/** An address without a language ("/", old "/how-it-works" links) moves to the English one, keeping day and dish. */
function ToDefaultLang() {
  const { pathname, search, hash } = useLocation();
  return <Navigate replace to={`${langPath(DEFAULT_LANG, pathname)}${search}${hash}`} />;
}

/** Pages exist under /en and /de only; any other first part is a missing page. */
function LangPages() {
  const { lang } = useParams();
  return isLang(lang) ? <Outlet /> : <NotFound />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <I18nProvider>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<ToDefaultLang />} />
            <Route path="/how-it-works" element={<ToDefaultLang />} />
            <Route path="/:lang" element={<LangPages />}>
              <Route index element={<Index />} />
              <Route path="how-it-works" element={<Technical />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </I18nProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
