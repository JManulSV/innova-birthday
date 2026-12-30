/**
 * Historial at `/history`: a read-only list of every email attempt in the send
 * log, newest first, with its result and the cause of each failure in Spanish.
 * Desktop shows a table and phones show stacked cards.
 *
 * @see SPEC 11, "Screen"
 */
import type { Metadata } from "next";

import { PaginationLinks } from "@/components/pagination-links";
import { listEmailHistory } from "@/lib/db/email-log";
import {
  getTotalPages,
  parseEmailType,
  parsePage,
  parseSendResult,
} from "@/lib/list-params";

import { HistoryCards, HistoryTable } from "./_components/history-table";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Historial · InnovaBirthday",
};

/**
 * Renders the list. Reads `q`, `result`, `type` and `page` from the URL, so a
 * view can be shared. Unknown values are ignored.
 *
 * @param props.searchParams - The URL parameters, as a promise (Next.js 16).
 */
export default async function HistoryPage(props: PageProps<"/history">) {
  const params = await props.searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const result = parseSendResult(params.result);
  const type = parseEmailType(params.type);

  const list = await listEmailHistory({
    q,
    result,
    type,
    page: parsePage(params.page),
  });

  // Filters kept by the pager, so changing page does not lose them.
  const keep = { result: result ?? "", type: type ?? "" };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Historial</h1>

      {list.rows.length === 0 ? (
        <p className="text-muted-foreground">Todavía no hay envíos.</p>
      ) : (
        <>
          <HistoryTable rows={list.rows} />
          <HistoryCards rows={list.rows} />
          <PaginationLinks
            basePath="/history"
            q={q}
            page={list.page}
            totalPages={getTotalPages(list.total)}
            keep={keep}
          />
        </>
      )}
    </div>
  );
}
