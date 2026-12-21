import { forwardRef, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Link, NavLink, useNavigate, type LinkProps, type NavLinkProps } from "react-router-dom";
import { useI18n } from "@/hooks/useI18n";

/** Page paths are written without a language ("/how-it-works"); the link adds the current one. */
function useLangTo(to: LinkProps["to"]): LinkProps["to"] {
  const { to: inLang } = useI18n();
  return typeof to === "string" && to.startsWith("/") ? inLang(to) : to;
}

/** Plain left clicks only; a new tab or window stays the browser's business. */
const isPlainClick = (event: MouseEvent<HTMLAnchorElement>) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * Moves between pages inside a view transition: the old page fades into the new one and the hero panel,
 * which both pages share, reshapes in place. Without support, or with reduced motion, it is a normal link.
 */
function useTransitionClick(to: LinkProps["to"]) {
  const navigate = useNavigate();
  return (event: MouseEvent<HTMLAnchorElement>) => {
    const canAnimate = typeof document.startViewTransition === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (event.defaultPrevented || !canAnimate || !isPlainClick(event)) return;
    event.preventDefault();
    document.startViewTransition(() => {
      flushSync(() => navigate(to));
      window.scrollTo(0, 0);
    });
  };
}

export const TransitionLink = forwardRef<HTMLAnchorElement, LinkProps>(({ to: path, onClick, ...props }, ref) => {
  const to = useLangTo(path);
  const transition = useTransitionClick(to);
  return <Link ref={ref} to={to} onClick={(event) => { onClick?.(event); transition(event); }} {...props} />;
});
TransitionLink.displayName = "TransitionLink";

export const TransitionNavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(({ to: path, onClick, ...props }, ref) => {
  const to = useLangTo(path);
  const transition = useTransitionClick(to);
  return <NavLink ref={ref} to={to} onClick={(event) => { onClick?.(event); transition(event); }} {...props} />;
});
TransitionNavLink.displayName = "TransitionNavLink";
