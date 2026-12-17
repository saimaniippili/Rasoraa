import { Injectable } from '@nestjs/common';
import { Observable, Subject, interval, map, merge } from 'rxjs';

export type OrderRealtimeEventType = 'order.created' | 'order.updated';

export interface OrderRealtimeEvent {
  type: OrderRealtimeEventType;
  orderId: string;
  orderNumber?: string;
  channel?: string;
  status?: string;
  order?: unknown;
  timestamp: string;
}

@Injectable()
export class OrderEventsService {
  private readonly events$ = new Subject<OrderRealtimeEvent>();

  emit(event: Omit<OrderRealtimeEvent, 'timestamp'>) {
    this.events$.next({
      ...event,
      timestamp: new Date().toISOString(),
    });
  }

  streamForStaff(): Observable<MessageEvent> {
    const dataStream$ = this.events$.pipe(
      map(
        (payload) =>
          ({
            type: payload.type,
            data: JSON.stringify(payload),
          }) as MessageEvent,
      ),
    );

    const heartbeat$ = interval(20_000).pipe(
      map(
        () =>
          ({
            type: 'heartbeat',
            data: JSON.stringify({ ok: true, ts: Date.now() }),
          }) as MessageEvent,
      ),
    );

    return merge(dataStream$, heartbeat$);
  }
}
