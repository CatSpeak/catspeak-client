import { Link } from "react-router-dom";
import { ArrowRight, Ticket } from "lucide-react";

import DiscoveryMiniCalendar from "./DiscoveryMiniCalendar";

/**
 * Discovery sidebar panel: hosts direct day selection via the mini calendar
 * and a quick link to the user's My Events hub (/workspace/events).
 */
const DiscoveryFilterPanel = ({
  lang,
  t,
  className = "",
  miniCalendarProps = {},
}) => {
  const discovery = t?.calendar?.discovery || {};
  const myEventsLinkLabel =
    discovery.myEventsLink ||
    discovery.myEvents ||
    t?.calendar?.workspaceEventsTitle ||
    "Sự kiện của tôi";

  return (
    <div className={className}>
      <DiscoveryMiniCalendar
        {...miniCalendarProps}
        lang={miniCalendarProps.lang || lang}
        t={t}
      />

      <Link
        to="/workspace/events"
        data-testid="discovery-my-events-link"
        className="mt-3 flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm font-semibold text-neutral-900 shadow-sm transition-colors hover:border-[var(--cath-primary,#990011)] hover:text-[var(--cath-primary,#990011)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:border-neutral-800 dark:bg-[#1a1a1a] dark:text-neutral-100 dark:hover:border-red-400 dark:hover:text-red-300 dark:focus-visible:ring-red-400"
      >
        <span className="inline-flex items-center gap-2.5">
          <Ticket
            size={18}
            aria-hidden="true"
            className="shrink-0 text-[var(--cath-primary,#990011)] dark:text-red-400"
          />
          <span>{myEventsLinkLabel}</span>
        </span>
        <ArrowRight
          size={16}
          aria-hidden="true"
          className="shrink-0 text-neutral-400 dark:text-neutral-500"
        />
      </Link>
    </div>
  );
};

export default DiscoveryFilterPanel;
