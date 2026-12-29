import { format } from 'date-fns';
import { CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ContactMessage } from '@/lib/admin-bookings';
import { inShopTime } from '@/lib/booking-slots';
import { cn } from '@/lib/utils';
import { ContactActions, Empty, LoadError, Loading, ScreenTitle } from './parts';

interface InboxScreenProps {
  messages: ContactMessage[] | null;
  error: boolean;
  hasMore: boolean;
  onShowOlder: () => void;
  onMarkAsRead: (id: string) => void;
}

export function InboxScreen({ messages, error, hasMore, onShowOlder, onMarkAsRead }: InboxScreenProps) {
  return (
    <>
      <ScreenTitle title="Inbox">Messages from the contact form</ScreenTitle>
      {error && <LoadError what="your messages" />}
      {!messages ? !error && <Loading /> : !messages.length ? <Empty>No messages yet.</Empty> : (
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
          {messages.map((msg) => (
            <article key={msg.id} className={cn('min-w-0 rounded-xl border bg-background p-4', msg.status === 'unread' && 'border-primary')}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 break-words font-body text-base font-semibold">{msg.name}</h2>
                {msg.status === 'unread' && <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-[#402D29]">New</span>}
              </div>
              <div className="text-xs text-muted-foreground">
                {msg.createdAt ? format(inShopTime(msg.createdAt), "MMM d, yyyy 'at' h:mm a") : 'No date'}
              </div>
              <div className="my-3 whitespace-pre-wrap break-words text-sm">{msg.message}</div>
              <ContactActions name={msg.name} phone={msg.phone} email={msg.email} />
              {msg.status === 'unread' && (
                <Button variant="ghost" className="mt-2 h-11 w-full" onClick={() => onMarkAsRead(msg.id)}>
                  <CheckCircle aria-hidden /> Mark as read
                </Button>
              )}
            </article>
          ))}
        </div>
      )}
      {hasMore && <Button variant="outline" className="mt-4 h-12 w-full" onClick={onShowOlder}>Show older messages</Button>}
    </>
  );
}
