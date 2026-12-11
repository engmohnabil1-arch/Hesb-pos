import React from 'react';
import { Clock, ClipboardList } from 'lucide-react';
import type { KdsTicket } from '../../types';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader } from '../ui/card';
import { ScrollArea } from '../ui/scroll-area';

export type KdsTicketStatus = KdsTicket['status'];

export interface KdsColumnDef {
  status: KdsTicketStatus;
  title: string;
  nextActionLabel?: string;
}

export const KDS_COLUMNS: KdsColumnDef[] = [
  { status: 'new', title: 'جديد', nextActionLabel: 'ابدأ التحضير' },
  { status: 'preparing', title: 'قيد التحضير', nextActionLabel: 'جاهز' },
  { status: 'ready', title: 'جاهز', nextActionLabel: 'تم التسليم' },
  { status: 'delivered', title: 'تم التسليم' },
];

/**
 * تحذير لوني من زمن الانتظار المُمرَّر كـ prop (`elapsedMinutes` في التذكرة).
 * SECURITY (audit T7): هذا التصنيف للعرض فقط — المكوّن لا يحسب زمنًا
 * ولا يغيّر حالة أي طلب؛ الانتقالات تتم عبر دوال للأعلى.
 */
export function getKdsWaitTone(
  elapsedMinutes: number,
): 'normal' | 'warning' | 'late' {
  if (!Number.isFinite(elapsedMinutes) || elapsedMinutes <= 0) return 'normal';
  if (elapsedMinutes >= 15) return 'late';
  if (elapsedMinutes >= 8) return 'warning';
  return 'normal';
}

export interface KdsTicketCardProps {
  ticket: KdsTicket;
  onAdvance?: (ticket: KdsTicket) => void;
  nextActionLabel?: string;
  formatElapsed?: (minutes: number) => string;
}

export const KdsTicketCard: React.FC<KdsTicketCardProps> = ({
  ticket,
  onAdvance,
  nextActionLabel,
  formatElapsed,
}) => {
  const tone = getKdsWaitTone(ticket.elapsedMinutes);
  const elapsedText = formatElapsed
    ? formatElapsed(ticket.elapsedMinutes)
    : `${ticket.elapsedMinutes} دقيقة`;
  const isDelivered = ticket.status === 'delivered';

  return (
    <Card
      className={cn(
        'border-2',
        tone === 'late' && 'border-destructive bg-destructive/5',
        tone === 'warning' && 'border-accent-foreground/40 bg-accent/30',
        tone === 'normal' && 'border-border',
      )}
    >
      <CardHeader className="flex-row items-center justify-between space-y-0 p-4 pb-2">
        <div className="flex items-center gap-2">
          <span className="text-xl font-extrabold tabular-nums">
            #{ticket.orderNumber}
          </span>
          {ticket.branch ? (
            <Badge variant="outline">{ticket.branch}</Badge>
          ) : null}
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1 text-sm font-bold tabular-nums',
            tone === 'late' && 'text-destructive',
            tone === 'warning' && 'text-accent-foreground',
          )}
        >
          <Clock className="h-4 w-4" />
          {elapsedText}
        </span>
      </CardHeader>
      <CardContent className="space-y-2 p-4 pt-0">
        {ticket.customerName ? (
          <p className="text-sm font-semibold">{ticket.customerName}</p>
        ) : null}

        <ul className="space-y-1.5">
          {ticket.items.map((item, index) => (
            <li
              key={`${ticket.id}-${index}`}
              className="flex items-start justify-between gap-2 rounded-xl bg-muted/50 px-3 py-2.5"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">
                  {item.name}
                </span>
                {item.modifiersText ? (
                  <span className="block truncate text-xs text-muted-foreground">
                    {item.modifiersText}
                  </span>
                ) : null}
                {item.notes ? (
                  <span className="block truncate text-xs font-semibold text-primary">
                    ملاحظة: {item.notes}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 rounded-md bg-background px-2 py-0.5 text-sm font-extrabold tabular-nums">
                ×{item.quantity}
              </span>
            </li>
          ))}
        </ul>

        {!isDelivered && nextActionLabel ? (
          <Button
            type="button"
            className="h-14 w-full text-base font-bold transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98]"
            onClick={() => onAdvance?.(ticket)}
            disabled={!onAdvance}
          >
            {nextActionLabel}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
};

export interface KdsBoardProps {
  tickets: KdsTicket[];
  columns?: KdsColumnDef[];
  onAdvanceTicket?: (ticket: KdsTicket) => void;
  formatElapsed?: (minutes: number) => string;
  emptyTitle?: string;
  emptyHint?: string;
}

export const KdsBoard: React.FC<KdsBoardProps> = ({
  tickets,
  columns = KDS_COLUMNS,
  onAdvanceTicket,
  formatElapsed,
  emptyTitle = 'لا توجد طلبات بعد',
  emptyHint = 'ستظهر الطلبات الجديدة هنا مباشرة.',
}) => {
  if (tickets.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card p-10 text-center text-muted-foreground">
        <ClipboardList className="h-12 w-12" />
        <p className="text-lg font-bold text-foreground">{emptyTitle}</p>
        <p className="text-sm">{emptyHint}</p>
      </div>
    );
  }

  return (
    <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {columns.map((column) => {
        const columnTickets = tickets.filter(
          (ticket) => ticket.status === column.status,
        );
        return (
          <section
            key={column.status}
            className="flex min-h-0 flex-col rounded-xl border bg-muted/30"
            aria-label={column.title}
          >
            <header className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="font-extrabold">{column.title}</h2>
              <Badge variant={columnTickets.length > 0 ? 'default' : 'secondary'}>
                {columnTickets.length}
              </Badge>
            </header>
            <ScrollArea className="min-h-0 flex-1 p-3">
              {columnTickets.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
                  لا توجد طلبات في «{column.title}»
                </p>
              ) : (
                <div className="flex flex-col gap-3 pb-2">
                  {columnTickets.map((ticket) => (
                    <KdsTicketCard
                      key={ticket.id}
                      ticket={ticket}
                      onAdvance={onAdvanceTicket}
                      nextActionLabel={column.nextActionLabel}
                      formatElapsed={formatElapsed}
                    />
                  ))}
                </div>
              )}
            </ScrollArea>
          </section>
        );
      })}
    </div>
  );
};
